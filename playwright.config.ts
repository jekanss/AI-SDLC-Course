import { defineConfig } from "@playwright/test";
import { E2E_API_PORT, E2E_DB_PATH, E2E_VITE_CACHE_DIR, E2E_VITE_OUT_DIR, E2E_WEB_PORT } from "./e2e/paths";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  retries: 0,
  fullyParallel: false,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // The HTML report lands in playwright-report/, with traces of the tests that failed.
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    channel: "chrome",
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      name: "api",
      command:
        "uv run --frozen python -m backend.seed && " +
        `uv run --frozen uvicorn backend.main:app --host 127.0.0.1 --port ${E2E_API_PORT}`,
      url: `http://127.0.0.1:${E2E_API_PORT}/api/counts`,
      env: { ACCOUNTABLE_DB_PATH: E2E_DB_PATH, PYTHONUNBUFFERED: "1" },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      name: "web",
      // The built app, as `npm run dev` serves it, so the speed tests measure what the owner gets.
      command: "npm run serve --workspace frontend",
      url: `http://localhost:${E2E_WEB_PORT}`,
      env: {
        ACCOUNTABLE_WEB_PORT: String(E2E_WEB_PORT),
        ACCOUNTABLE_API_PORT: String(E2E_API_PORT),
        VITE_STRICT_I18N: "1",
        ACCOUNTABLE_VITE_CACHE_DIR: E2E_VITE_CACHE_DIR,
        ACCOUNTABLE_VITE_OUT_DIR: E2E_VITE_OUT_DIR,
      },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
