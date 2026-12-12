import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
try {
  writeFileSync(
    ".env",
    [
      "DATABASE_URL=pglite:.local/db",
      "BETTER_AUTH_SECRET=" + randomBytes(48).toString("hex"),
      "BETTER_AUTH_URL=http://localhost:5173",
      "APP_ORIGIN=http://localhost:5173",
      "PORT=3000",
      "NODE_ENV=development",
      "",
    ].join("\n"),
    { flag: "wx" },
  );
  console.log("Local environment ready.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Existing .env preserved.");
}
