import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { csvCell } from "../server/views.ts";
import { openDb, migrate, rows } from "../server/db.ts";
import { createApp } from "../server/app.ts";
import { stages, localDay } from "../shared/model.ts";

test("upgrades existing records once without inventing history", async () => {
  const db = openDb("pglite:memory://");
  try {
    for (const stmt of readFileSync("migrations/001-initial.sql", "utf8")
      .split(";")
      .filter((s) => s.trim()))
      await rows(db, stmt);
    await rows(db, "create table schema_migrations(name text primary key)");
    await rows(db, "insert into schema_migrations values('001-initial.sql')");
    await rows(
      db,
      `insert into "user"(id,name,email) values('u','Student','upgrade@example.test')`,
    );
    await rows(
      db,
      `insert into applications(user_id,company,role,status,notes,sample_key) values('u','Older','Real role','saved','Keep my notes',null),('u','Example Labs','Backend Intern','saved','Edited sample','demo-assessment')`,
    );
    await migrate(db);
    await migrate(db);
    const records = await rows<{
      role: string;
      notes: string;
      checklist: unknown[];
    }>(db, "select role, notes, checklist from applications order by role");
    assert.deepEqual(
      records.map((r) => [r.role, r.notes, r.checklist.length]),
      [
        ["Backend Intern", "Edited sample", 2],
        ["Real role", "Keep my notes", 0],
      ],
    );
    assert.deepEqual(await rows(db, "select * from application_history"), []);
  } finally {
    await db.destroy();
  }
});
test("CSV quotes cells and neutralizes formula prefixes after whitespace", () => {
  for (const value of ["  =1", "\u200b+1", "\t-1", "\u00a0@abc"])
    assert.ok(csvCell(value).startsWith("\"'"));
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});
test("private application lifecycle, validation and dashboard boundaries", async (t) => {
  const db = openDb("pglite:memory://"),
    origin = "http://localhost:5173";
  const now = new Date("2026-12-12T18:30:00Z");
  await migrate(db);
  await migrate(db);
  const server = createApp(
    db,
    origin,
    randomBytes(48).toString("hex"),
    () => now,
  ).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    await db.destroy();
  });
  const base =
    "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api";
  async function req(
    path: string,
    method = "GET",
    cookie = "",
    body?: unknown,
    from = origin,
  ) {
    return fetch(base + path, {
      method,
      headers: {
        origin: from,
        cookie,
        "Content-Type": "application/json",
        "X-Time-Zone": "Asia/Kolkata",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  async function register(name: string) {
    const r = await req("/auth/sign-up/email", "POST", "", {
      email: name + "@example.test",
      name,
      password: "integration-password",
    });
    assert.equal(r.status, 200, await r.text());
    return r.headers
      .getSetCookie()
      .map((s) => s.split(";")[0])
      .join("; ");
  }
  assert.equal((await req("/health")).status, 200);
  assert.equal((await req("/applications")).status, 401);
  const a = await register("alpha"),
    b = await register("beta");
  assert.equal(
    (await (await req("/dashboard", "GET", a)).json()).recent.length,
    0,
  );
  const ids: string[] = [];
  const offsets = [24, -1, 0, null, 168, null, null];
  for (const [i, status] of stages.entries()) {
    const hours = offsets[i];
    const r = await req("/applications", "POST", a, {
      company: i < 2 ? "Example Labs" : "Company " + i,
      role: "Role " + i,
      status,
      appliedOn: i ? "2026-12-13" : null,
      nextAction: hours === null ? null : "Task " + i,
      nextActionAt:
        hours === null ? null : new Date(+now + hours * 3600000).toISOString(),
    });
    const value = await r.json();
    assert.equal(r.status, 201, JSON.stringify(value));
    ids.push(value.id);
  }
  const dash = async () => (await req("/dashboard", "GET", a)).json();
  const snapshot = await dash();
  assert.deepEqual(snapshot.counts, {
    submitted: 6,
    active: 3,
    interviews: 1,
    offers: 1,
  });
  assert.equal(snapshot.recent.length, 5);
  assert.deepEqual(
    snapshot.overdue.map((r: { id: string }) => r.id),
    [ids[1]],
  );
  assert.deepEqual(
    snapshot.upcoming.map((r: { id: string }) => r.id),
    [ids[2], ids[0]],
  );
  assert.equal(localDay(new Date(+now - 1), "Asia/Kolkata"), "2026-12-12");
  assert.equal(localDay(now, "Asia/Kolkata"), "2026-12-13");
  for (const count of [7, 0])
    assert.deepEqual(await (await req("/demo", "POST", b)).json(), {
      inserted: count,
    });
  assert.deepEqual(await dash(), snapshot);
  const path = "/applications/" + ids[0];
  for (const method of ["GET", "PATCH", "DELETE"])
    assert.equal(
      (
        await req(
          path,
          method,
          b,
          method === "PATCH" ? { company: "Changed" } : undefined,
        )
      ).status,
      404,
    );
  assert.equal(
    (await (await req(path, "GET", a)).json()).company,
    "Example Labs",
  );
  for (const invalid of [
    { company: " " },
    { jobUrl: "javascript:void(0)" },
    { userId: "unknown" },
    { status: "applied", appliedOn: "2026-02-30" },
    { status: "applied", appliedOn: "2026-12-14" },
    { nextActionAt: null },
  ])
    assert.equal((await req(path, "PATCH", a, invalid)).status, 422);
  assert.equal(
    (
      await req(
        path,
        "PATCH",
        a,
        { company: "Changed" },
        "https://elsewhere.example",
      )
    ).status,
    403,
  );
  const list = async (q: string) =>
    (await req("/applications?" + q, "GET", a)).json();
  assert.equal(
    (await list("q=EXAMPLE&sort=action_asc&pageSize=1&page=2")).items[0].id,
    ids[0],
  );
  assert.equal((await list("q=example&status=applied")).total, 1);
  assert.equal((await list("q=%25")).total, 0);
  assert.deepEqual(await dash(), snapshot);
  const edit = async (patch: unknown) => {
    const r = await req(path, "PATCH", a, patch);
    assert.equal(r.status, 200);
    return r.json();
  };
  assert.equal(
    (await edit({ status: "applied", appliedOn: "2026-12-13" })).appliedOn,
    "2026-12-13",
  );
  assert.equal(
    (await edit({ nextAction: null, nextActionAt: null })).status,
    "applied",
  );
  await edit({ nextAction: "Later", nextActionAt: now.toISOString() });
  assert.equal((await edit({ status: "rejected" })).nextAction, null);
  await t.test(
    "private views, detail fields, history and filtered export",
    async () => {
      const get = async (p: string, c = a) => (await req(p, "GET", c)).json();
      const otherSample = (await get("/applications?q=backend", b)).items[0];
      const sample = await get("/applications/" + otherSample.id, b);
      assert.equal(sample.interestRating, 4);
      assert.equal(sample.checklist.length, 2);
      assert.equal(otherSample.checklist, undefined);
      const detail = await get(path);
      assert.deepEqual(
        detail.history.map((v: { current: string }) => v.current),
        ["rejected", "applied"],
      );
      assert.deepEqual(detail.checklist, []);
      const task = { id: crypto.randomUUID(), text: "Read notes", done: false };
      await edit({ checklist: [task], source: "Referral", interestRating: 5 });
      assert.equal((await get(path)).checklist[0].text, "Read notes");
      for (const invalid of [
        { interestRating: 6 },
        { contacts: [{ id: task.id, name: "A", email: "bad" }] },
        { documents: [{ id: task.id, label: "Resume", url: "file:///x" }] },
        { checklist: Array(51).fill(task) },
      ])
        assert.equal((await req(path, "PATCH", a, invalid)).status, 422);
      const stale = await fetch(base + path, {
        method: "PATCH",
        headers: {
          origin,
          cookie: a,
          "Content-Type": "application/json",
          "If-Match": detail.revision,
        },
        body: JSON.stringify({ checklist: [] }),
      });
      assert.equal(stale.status, 409);
      assert.equal((await get(path)).checklist.length, 1);
      const cal =
        "/views/calendar?start=2026-12-12T00:00:00Z&end=2026-12-13T00:00:00Z";
      for (const p of [
        "/views/board",
        cal,
        "/views/analytics",
        "/applications/export.csv",
      ])
        assert.equal((await req(p)).status, 401);
      assert.deepEqual(
        (await get("/views/board")).map((r: { id: string }) => r.id).sort(),
        [...ids].sort(),
      );
      assert.deepEqual(
        (await get(cal)).map((r: { id: string }) => r.id),
        [ids[1], ids[2]],
      );
      assert.equal(
        (await get("/views/analytics")).find(
          (r: { status: string }) => r.status === "rejected",
        ).count,
        2,
      );
      await edit({ notes: 'line one, "quoted"\nline two', role: "=SUM(1)" });
      const csv = await (
        await req(
          "/applications/export.csv?q=EXAMPLE&pageSize=1&page=2",
          "GET",
          a,
        )
      ).text();
      assert.ok(csv.includes('"\'=SUM(1)"'));
      assert.ok(csv.includes('"line one, ""quoted""\nline two"'));
      assert.ok(csv.includes("Role 1"));
      assert.ok(!csv.includes("Backend Intern"));
    },
  );
  assert.equal((await req("/auth/sign-out", "POST", a, {})).status, 200);
  assert.equal((await req(path, "GET", a)).status, 401);
  const login = await req("/auth/sign-in/email", "POST", "", {
    email: "alpha@example.test",
    password: "integration-password",
  });
  const renewed = login.headers
    .getSetCookie()
    .map((s) => s.split(";")[0])
    .join("; ");
  assert.equal(
    (await (await req(path, "GET", renewed)).json()).status,
    "rejected",
  );
  assert.equal((await req(path, "DELETE", renewed)).status, 204);
  assert.equal((await req(path, "GET", renewed)).status, 404);
});
