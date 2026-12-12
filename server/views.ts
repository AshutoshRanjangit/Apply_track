import type { Express } from "express";
import { z } from "zod";
import { rows, type DB } from "./db.ts";
import { stages } from "../shared/model.ts";
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (
    /^[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\ufeff]*[=+@\-＝＋＠－]/u.test(
      s,
    ) ||
    /^[\t\r\n]/.test(s)
  )
    s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function registerViews(app: Express, db: DB) {
  const card =
    'id,company,role,status,next_action as "nextAction",next_action_at as "nextActionAt"';
  app.get("/api/views/board", async (_req, res) =>
    res.json(
      await rows(
        db,
        "select " +
          card +
          " from applications where user_id=$1 order by updated_at desc,id",
        [res.locals.user],
      ),
    ),
  );
  app.get("/api/views/calendar", async (req, res) => {
    const range = z
      .strictObject({ start: z.iso.datetime(), end: z.iso.datetime() })
      .refine(
        (r) =>
          Date.parse(r.end) > Date.parse(r.start) &&
          Date.parse(r.end) - Date.parse(r.start) <= 32 * 86400000,
      )
      .parse(req.query);
    res.json(
      await rows(
        db,
        "select " +
          card +
          " from applications where user_id=$1 and next_action_at >= $2 and next_action_at < $3 order by next_action_at,id",
        [res.locals.user, range.start, range.end],
      ),
    );
  });
  app.get("/api/views/analytics", async (_req, res) => {
    const counts = await rows<{ status: string; n: number }>(
      db,
      "select status,count(*)::int as n from applications where user_id=$1 group by status",
      [res.locals.user],
    );
    res.json(
      stages.map((status) => ({
        status,
        count: counts.find((c) => c.status === status)?.n ?? 0,
      })),
    );
  });
}
