import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { betterAuth } from "better-auth";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { z } from "zod";
import { rows, type DB } from "./db.ts";
import {
  editable,
  defaults,
  localDay,
  validateRecord,
  stages,
  type Fields,
  type Application,
} from "../shared/model.ts";

import { csvCell, registerViews } from "./views.ts";
import { extras } from "../shared/details.ts";
import {
  detailProjection,
  setExtraFields,
  assessmentExtras,
} from "./details.ts";
const patchSchema = editable.extend(extras.shape).partial();
const historyProjection =
  "," +
  `coalesce((select jsonb_agg(jsonb_build_object('previous',h.previous,'current',h.current,'at',h.at) order by h.id desc) from application_history h where h.application_id=applications.id),'[]'::jsonb) as history`;
const columns = {
  company: "company",
  role: "role",
  status: "status",
  workMode: "work_mode",
  location: "location",
  notes: "notes",
  appliedOn: "applied_on",
  jobUrl: "job_url",
  nextAction: "next_action",
  nextActionAt: "next_action_at",
} satisfies Record<keyof Fields, string>;
const keys = Object.keys(columns) as (keyof Fields)[];
const projection =
  keys
    .map(
      (k) =>
        (k === "appliedOn" ? "to_char(applied_on,'YYYY-MM-DD')" : columns[k]) +
        ' as "' +
        k +
        '"',
    )
    .join(",") +
  ',id,created_at as "createdAt",updated_at as "updatedAt",(sample_key is not null) as sample';
const querySchema = z.strictObject({
  q: z.string().max(120).default(""),
  status: z.enum(stages).optional(),
  sort: z
    .enum(["updated_desc", "applied_desc", "action_asc"])
    .default("updated_desc"),
  page: z.coerce.number().int().min(1).max(10000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const order = {
  updated_desc: "updated_at desc",
  applied_desc: "applied_on desc nulls last",
  action_asc: "next_action_at asc nulls last",
};
function fail(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}
async function insert(
  db: DB,
  user: string,
  data: Fields,
  sample: string | null = null,
) {
  const vals = [user, sample, ...keys.map((k) => data[k])];
  return (
    await rows<Application>(
      db,
      "insert into applications(user_id,sample_key," +
        keys.map((k) => columns[k]).join(",") +
        ") values(" +
        vals.map((_, i) => "$" + (i + 1)).join(",") +
        ") on conflict(user_id,sample_key) do nothing returning " +
        projection,
      vals,
    )
  )[0];
}
export function createApp(
  db: DB,
  origin: string,
  secret: string,
  clock = () => new Date(),
) {
  const auth = betterAuth({
    database: { db, type: "postgres" },
    baseURL: origin,
    secret,
    trustedOrigins: [origin],
    emailAndPassword: { enabled: true },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 80,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 10 },
      },
    },
    advanced: { useSecureCookies: origin.startsWith("https://") },
  });
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", (req, res, next) => {
    const start = Date.now(),
      id = randomUUID();
    res.set({ "Cache-Control": "no-store", "X-Request-ID": id });
    res.on("finish", () =>
      console.info(
        id,
        req.method,
        req.route?.path || "/api",
        res.statusCode,
        Date.now() - start,
      ),
    );
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.headers.origin !== origin
    ) {
      fail(res, 403, "ORIGIN", "Request origin was rejected.");
      return;
    }
    next();
  });
  app.get("/api/health", async (_req, res) => {
    try {
      await rows(db, "select id from applications limit 0");
      res.json({ ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use("/api", express.json({ limit: "768kb" }));
  app.use(
    ["/api/applications", "/api/dashboard", "/api/demo", "/api/views"],
    async (req, res, next) => {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });
      if (!session) {
        fail(res, 401, "SESSION", "Sign in to continue.");
        return;
      }
      res.locals.user = session.user.id;
      try {
        res.locals.day = localDay(
          clock(),
          req.get("X-Time-Zone") || "Asia/Kolkata",
        );
      } catch {
        fail(res, 400, "TIME_ZONE", "Invalid time zone.");
        return;
      }
      next();
    },
  );
  app.param("id", (_req, res, next, id) => {
    if (!z.uuid().safeParse(id).success) {
      fail(res, 400, "BAD_ID", "Invalid application ID.");
      return;
    }
    next();
  });
  registerViews(app, db);
  const listWhere =
    " from applications where user_id=$1 and (strpos(lower(company),lower($2))>0 or strpos(lower(role),lower($2))>0) and ($3::text is null or status=$3)";
  app.get("/api/applications/export.csv", async (req, res) => {
    const { q, status, sort } = querySchema.parse(req.query);
    const records = await rows<Application>(
      db,
      "select " + projection + listWhere + " order by " + order[sort] + ",id",
      [res.locals.user, q, status ?? null],
    );
    const lines = [
      keys.map(csvCell).join(","),
      ...records.map((r) =>
        keys
          .map((k) =>
            csvCell(
              k === "nextActionAt" && r.nextActionAt
                ? new Date(r.nextActionAt!).toISOString()
                : r[k],
            ),
          )
          .join(","),
      ),
    ];
    res
      .attachment("applytrack-applications.csv")
      .type("text/csv")
      .send("\uFEFF" + lines.join("\r\n") + "\r\n");
  });
  app.get("/api/applications", async (req, res) => {
    const { q, status, sort, page, pageSize } = querySchema.parse(req.query);
    const args = [res.locals.user, q, status || null];
    const where = listWhere;
    const result = await db
      .transaction()
      .setIsolationLevel("repeatable read")
      .execute(async (tx) => ({
        total: (
          await rows<{ n: number }>(
            tx,
            "select count(*)::int as n" + where,
            args,
          )
        )[0].n,
        items: await rows(
          tx,
          "select " +
            projection +
            where +
            " order by " +
            order[sort] +
            ",id limit $4 offset $5",
          [...args, pageSize, (page - 1) * pageSize],
        ),
      }));
    res.json({ ...result, page, pageSize });
  });
  app.post("/api/applications", async (req, res) => {
    const patch = editable.partial().parse(req.body);
    res
      .status(201)
      .json(
        await insert(
          db,
          res.locals.user,
          validateRecord({ ...defaults, ...patch }, res.locals.day),
        ),
      );
  });
  const owned = " from applications where user_id=$1 and id=$2";
  app.get("/api/applications/:id", async (req, res) => {
    const [r] = await rows(
      db,
      "select " + projection + detailProjection + historyProjection + owned,
      [res.locals.user, req.params.id],
    );
    if (r) res.json(r);
    else fail(res, 404, "NOT_FOUND", "Application unavailable.");
  });
  app.patch("/api/applications/:id", async (req, res) => {
    const input = patchSchema.parse(req.body);
    const patch = editable.partial().strip().parse(input);
    const extra = extras.partial().strip().parse(input);
    const ids = [res.locals.user, req.params.id];
    const r = await db.transaction().execute(async (tx) => {
      const [old] = await rows<Application & { revision: string }>(
        tx,
        "select " +
          projection +
          ",updated_at::text as revision" +
          owned +
          " for update",
        ids,
      );
      if (!old) return;
      if (req.get("If-Match") && req.get("If-Match") !== old.revision)
        return "conflict";
      const base: Record<string, unknown> = Object.fromEntries(
        keys.map((k) => [k, old[k]]),
      );
      if (base.nextActionAt instanceof Date)
        base.nextActionAt = base.nextActionAt.toISOString();
      const merged = { ...base, ...patch };
      if (
        patch.status &&
        patch.status !== old.status &&
        ["rejected", "withdrawn"].includes(patch.status)
      ) {
        merged.nextAction = null;
        merged.nextActionAt = null;
      }
      const data = validateRecord(merged, res.locals.day);
      await setExtraFields(tx, res.locals.user, old.id, extra);
      if (old.status !== data.status)
        await rows(
          tx,
          "insert into application_history(application_id,previous,current) values($1,$2,$3)",
          [old.id, old.status, data.status],
        );
      return (
        await rows(
          tx,
          "update applications set " +
            keys.map((k, i) => columns[k] + "=$" + (i + 3)).join(",") +
            ", updated_at=clock_timestamp() where user_id=$1 and id=$2 returning " +
            projection +
            detailProjection +
            historyProjection,
          [...ids, ...keys.map((k) => data[k])],
        )
      )[0];
    });
    if (r === "conflict")
      fail(
        res,
        409,
        "CONFLICT",
        "This application changed. Reload before editing again.",
      );
    else if (r) res.json(r);
    else fail(res, 404, "NOT_FOUND", "Application unavailable.");
  });
  app.delete("/api/applications/:id", async (req, res) => {
    if (
      (
        await rows(db, "delete" + owned + " returning id", [
          res.locals.user,
          req.params.id,
        ])
      ).length
    )
      res.status(204).end();
    else fail(res, 404, "NOT_FOUND", "Application unavailable.");
  });
  app.get("/api/dashboard", async (_req, res) => {
    const user = res.locals.user,
      now = clock(),
      end = new Date(+now + 168 * 3600000);
    const result = await db
      .transaction()
      .setIsolationLevel("repeatable read")
      .execute(async (tx) => {
        const source = " from applications where user_id=$1";
        const [counts] = await rows(
          tx,
          "select count(*) filter(where status<>'saved')::int as submitted,count(*) filter(where status in ('applied','assessment','interview'))::int as active,count(*) filter(where status='interview')::int as interviews,count(*) filter(where status='offer')::int as offers" +
            source,
          [user],
        );
        const select = "select " + projection + source;
        return {
          counts,
          recent: await rows(
            tx,
            select + " order by updated_at desc,id limit 5",
            [user],
          ),
          overdue: await rows(
            tx,
            select + " and next_action_at<$2 order by next_action_at,id",
            [user, now],
          ),
          upcoming: await rows(
            tx,
            select +
              " and next_action_at >= $2 and next_action_at < $3 order by next_action_at,id",
            [user, now, end],
          ),
          serverTime: now,
        };
      });
    res.json(result);
  });
  app.post("/api/demo", async (_req, res) => {
    const companies = [
      "Fieldwork",
      "Linear Studio",
      "Example Labs",
      "Northstar",
      "Arc Systems",
      "Example Labs",
      "Atlas Design",
    ];
    const roles = [
      "Product Design Intern",
      "Frontend Engineer",
      "Backend Intern",
      "UX Research Intern",
      "Software Engineer",
      "Data Analyst",
      "Design Associate",
    ];
    const actions = [
      "Review posting",
      "Follow up",
      "Submit coding test",
      "Prepare interview",
      "Review offer",
      null,
      null,
    ];
    const hours = [24, -24, 24, 72, 144, 0, 0],
      now = clock();
    const inserted = await db.transaction().execute(async (tx) => {
      let n = 0;
      for (const [i, status] of stages.entries()) {
        const data = {
          ...defaults,
          status,
          company: companies[i],
          role: roles[i],
          workMode: "hybrid" as const,
          location: "Bengaluru",
          appliedOn: i ? res.locals.day : null,
          nextAction: actions[i],
          nextActionAt: actions[i]
            ? new Date(+now + hours[i] * 3600000).toISOString()
            : null,
          notes: i === 2 ? "Review SQL joins before the test." : null,
        };
        const sample = await insert(
          tx,
          res.locals.user,
          data,
          "demo-" + status,
        );
        if (sample) {
          n++;
          if (i === 2)
            await setExtraFields(
              tx,
              res.locals.user,
              sample.id,
              assessmentExtras,
            );
        }
      }
      return n;
    });
    res.json({ inserted });
  });
  app.use("/api", (_req, res) => {
    fail(res, 404, "NOT_FOUND", "API route unavailable.");
  });
  app.use(express.static(resolve("dist/web")));
  app.get("/{*path}", (_req, res) =>
    res.sendFile(resolve("dist/web/index.html")),
  );
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) {
      res.status(422).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Check the highlighted fields.",
          fields: Object.fromEntries(
            err.issues.map((i) => [i.path.join(".") || "form", i.message]),
          ),
        },
      });
      return;
    }
    if (
      err instanceof SyntaxError ||
      (err as { status?: number }).status === 413
    ) {
      fail(res, 400, "BAD_BODY", "Invalid request body.");
      return;
    }
    fail(res, 500, "SERVER_ERROR", "Unable to complete the request.");
  });
  return app;
}
