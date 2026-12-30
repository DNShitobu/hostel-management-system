// Browser tests. They run a production build against the test database at phone width.
// Run with: npm run test:e2e
import { readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const env = readFileSync(".env", "utf8");
const database = /^TEST_DATABASE_URL="(.+)"$/m.exec(env)?.[1] ?? "";
if (!database.endsWith("_test")) throw new Error("TEST_DATABASE_URL must point at a _test database");

process.env.DATABASE_URL = database;
process.env.MESSAGE_LOG = path.resolve("test-output/messages.log");
process.env.STORAGE_DIR = path.resolve("test-output/storage");

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-output/results",
  globalSetup: "./tests/e2e/setup.ts",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: "chrome",
    viewport: { width: 375, height: 812 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npx next start -H 127.0.0.1 -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      DATABASE_URL: database,
      MESSAGE_LOG: process.env.MESSAGE_LOG,
      STORAGE_DIR: process.env.STORAGE_DIR,
    },
  },
});
