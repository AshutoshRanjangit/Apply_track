import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname } from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import {
  Kysely,
  PostgresDialect,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  sql,
  CompiledQuery,
  type Driver,
  type DatabaseConnection,
} from "kysely";
function embeddedDialect(client: PGlite) {
  // Embedded PostgreSQL has one connection. Hold it for the complete transaction.
  let tail = Promise.resolve(),
    release = () => {};
  const connection: DatabaseConnection = {
    async executeQuery<R>(q: CompiledQuery) {
      const result = await client.query<R>(q.sql, [...q.parameters]);
      return {
        rows: result.rows,
        numAffectedRows: BigInt(result.affectedRows || 0),
      };
    },
    async *streamQuery() {
      throw new Error("Streaming is unavailable in embedded mode.");
    },
  };
  const driver: Driver = {
    async init() {
      await client.waitReady;
    },
    async acquireConnection() {
      const previous = tail;
      let unlock!: () => void;
      tail = new Promise<void>((r) => {
        unlock = r;
      });
      await previous;
      release = unlock;
      return connection;
    },
    async releaseConnection() {
      release();
    },
    async beginTransaction(_c, settings) {
      await client.exec(
        "BEGIN" +
          (settings.isolationLevel
            ? " ISOLATION LEVEL " + settings.isolationLevel
            : ""),
      );
    },
    async commitTransaction() {
      await client.exec("COMMIT");
    },
    async rollbackTransaction() {
      await client.exec("ROLLBACK");
    },
    async destroy() {
      await client.close();
    },
  };
  return {
    createDriver: () => driver,
    createAdapter: () => new PostgresAdapter(),
    createIntrospector: (db: Kysely<any>) => new PostgresIntrospector(db),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  };
}
export function openDb(url: string) {
  if (!url) throw new Error("Set DATABASE_URL in .env.");
  let dialect;
  if (url.startsWith("pglite:")) {
    const path = url.slice(7);
    if (path && path !== "memory://")
      mkdirSync(dirname(path), { recursive: true });
    dialect = embeddedDialect(new PGlite(path || undefined));
  } else {
    if (!/^postgres(ql)?:\/\//.test(url))
      throw new Error("Expected a PostgreSQL connection URL.");
    dialect = new PostgresDialect({
      pool: new pg.Pool({ connectionString: url }),
    });
  }
  return new Kysely<Record<string, never>>({ dialect });
}
export type DB = ReturnType<typeof openDb>;
export async function rows<T>(db: DB, query: string, values: unknown[] = []) {
  return (await db.executeQuery<T>(CompiledQuery.raw(query, values))).rows;
}
export async function migrate(db: DB) {
  await db.transaction().execute(async (tx) => {
    await sql`select pg_advisory_xact_lock(702621)`.execute(tx);
    await sql`create table if not exists schema_migrations(name text primary key)`.execute(
      tx,
    );
    for (const name of readdirSync("migrations")
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      if (
        (
          await rows(tx, "select name from schema_migrations where name=$1", [
            name,
          ])
        ).length
      )
        continue;
      for (const statement of readFileSync("migrations/" + name, "utf8")
        .split(";")
        .filter((s) => s.trim()))
        await rows(tx, statement);
      await rows(tx, "insert into schema_migrations(name) values($1)", [name]);
    }
  });
}
