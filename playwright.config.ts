import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const installed = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:4197",
    launchOptions: {
      executablePath:
        process.env.BROWSER_PATH ||
        (existsSync(installed) ? installed : undefined),
    },
  },
  webServer: {
    command: "node tests/browser-server.mjs",
    url: "http://127.0.0.1:4197/api/health",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
