import os from "node:os";
import path from "node:path";

/** The end-to-end tests' own database, so a test run never touches the owner's data. */
export const E2E_DIR = path.join(os.tmpdir(), "accountable-e2e");
export const E2E_DB_PATH = path.join(E2E_DIR, "accountable.db");

export const E2E_API_PORT = 8100;
export const E2E_WEB_PORT = 5273;

// Playwright loads these files as CommonJS, where __dirname is defined.
export const ROOT = path.resolve(__dirname, "..");
