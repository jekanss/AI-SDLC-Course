import os from "node:os";
import path from "node:path";

/** The end-to-end tests' own database, so a test run never touches the owner's data. */
export const E2E_DIR = path.join(os.tmpdir(), "accountable-e2e");
export const E2E_DB_PATH = path.join(E2E_DIR, "accountable.db");
/** Vite's cache for the tests' web server, apart from the one `npm run dev` uses. */
export const E2E_VITE_CACHE_DIR = path.join(E2E_DIR, "vite-cache");
/** Where the tests' web server builds the app, apart from the owner's `frontend/dist`. */
export const E2E_VITE_OUT_DIR = path.join(E2E_DIR, "dist");

export const E2E_API_PORT = 8100;
export const E2E_WEB_PORT = 5273;

// Playwright loads these files as CommonJS, where __dirname is defined.
export const ROOT = path.resolve(__dirname, "..");
