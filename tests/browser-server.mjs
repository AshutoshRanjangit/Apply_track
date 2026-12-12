import { randomBytes } from "node:crypto";
import { openDb, migrate } from "../dist/server/db.js";
import { createApp } from "../dist/server/app.js";
const origin = "http://127.0.0.1:4197";
const db = openDb("pglite:memory://");
await migrate(db);
createApp(db, origin, randomBytes(48).toString("hex")).listen(
  4197,
  "127.0.0.1",
);
