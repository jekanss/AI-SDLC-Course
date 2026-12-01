import { defineConfig } from "@playwright/test";
import { LOCAL_SETTINGS, SESSION_FILE } from "./e2e/helpers/auth";
import { clearViteLock } from "./e2e/helpers/app";
import { E2E_API_PORT, E2E_DB_PATH, E2E_VITE_CACHE_DIR, E2E_VITE_OUT_DIR, E2E_WEB_PORT } from "./e2e/paths";

// The last run's web server was stopped by force and may have left Vite's lock behind.
// Only the runner, before it starts the servers: the workers load this file too.
if (!process.env.TEST_WORKER_INDEX) clearViteLock(E2E_VITE_CACHE_DIR);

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
  // Signs in once as Sam Taylor, after the servers start; every test starts from that storage.
  globalSetup: "./e2e/global-setup.ts",
  use: {
    storageState: SESSION_FILE,
    channel: "chrome",
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      name: "api",
      command:
        "uv run --frozen python -m backend.seed --local && " +
        `uv run --frozen uvicorn backend.main:app --host 127.0.0.1 --port ${E2E_API_PORT}`,
      // One of the few routes that answer without a session.
      url: `http://127.0.0.1:${E2E_API_PORT}/api/health`,
      // Local sign-in on the tests' own SQLite file. Supabase's settings are set empty, so
      // nothing from the owner's shell or settings file reaches the API (decision 20).
      env: { ...LOCAL_SETTINGS, ACCOUNTABLE_DB_PATH: E2E_DB_PATH, PYTHONUNBUFFERED: "1" },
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
        ...LOCAL_SETTINGS,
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
