import { openDb, migrate } from "./db.ts";
const db = openDb(
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || "",
);
try {
  await migrate(db);
  console.log("Migrations applied.");
} finally {
  await db.destroy();
}
