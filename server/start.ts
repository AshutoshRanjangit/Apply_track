import { openDb } from "./db.ts";
import { createApp } from "./app.ts";
const {
  APP_ORIGIN: origin,
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: url,
  DATABASE_URL: database,
  PORT = "3000",
} = process.env;
if (
  !origin ||
  new URL(origin).origin !== origin ||
  origin !== url ||
  !secret ||
  secret.length < 32 ||
  secret.startsWith("REPLACE_")
)
  throw new Error(
    "Configure matching origins and a random auth secret of at least 32 characters.",
  );
if (
  process.env.NODE_ENV === "production" &&
  (!origin.startsWith("https://") || database?.startsWith("pglite:"))
)
  throw new Error("Production requires HTTPS and a PostgreSQL service.");
const port = Number(PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT.");
const db = openDb(database || "");
const server = createApp(db, origin, secret).listen(port, "0.0.0.0", () =>
  console.log("ApplyTrack listening on port " + port),
);
process.on("SIGTERM", () =>
  server.close(() => {
    void db.destroy();
  }),
);
