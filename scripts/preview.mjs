process.env.PORT = "4173";
process.env.APP_ORIGIN = "http://localhost:4173";
process.env.BETTER_AUTH_URL = process.env.APP_ORIGIN;
process.env.NODE_ENV = "development";
await import("../dist/server/start.js");
