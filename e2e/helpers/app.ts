import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { ROOT } from "../paths";
import { LOCAL_SETTINGS } from "./auth";

const isWindows = process.platform === "win32";

/** Ports of its own, apart from `npm run dev` (8000, 5173) and the other tests (8100, 5273). */
export const APP_API_PORT = 8101;
export const APP_WEB_PORT = 5274;
export const APP_URL = `http://localhost:${APP_WEB_PORT}`;

export type RunningApp = { child: ChildProcess; output: string[] };

/**
 * Starts the command `npm run dev:local` runs, `scripts/dev.mjs --local --no-open`,
 * on its own ports with the database at `dbPath`, Vite's cache and build in
 * `viteDir`, apart from the owner's, and waits until the app answers through the
 * web server. Local sign-in, and never Supabase, whatever the shell holds.
 */
export async function startApp(dbPath: string, viteDir: string, timeoutMs = 150_000): Promise<RunningApp> {
  const output: string[] = [];
  clearViteLock(path.join(viteDir, "cache"));
  const child = spawn(process.execPath, [path.join(ROOT, "scripts", "dev.mjs"), "--local", "--no-open"], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...LOCAL_SETTINGS,
      ACCOUNTABLE_DB_PATH: dbPath,
      ACCOUNTABLE_API_PORT: String(APP_API_PORT),
      ACCOUNTABLE_WEB_PORT: String(APP_WEB_PORT),
      ACCOUNTABLE_VITE_CACHE_DIR: path.join(viteDir, "cache"),
      ACCOUNTABLE_VITE_OUT_DIR: path.join(viteDir, "dist"),
    },
    stdio: ["ignore", "pipe", "pipe"],
    // Elsewhere than Windows it leads a process group, so the whole group can be stopped.
    detached: !isWindows,
    windowsHide: true,
  });
  child.stdout!.on("data", (chunk) => output.push(String(chunk)));
  child.stderr!.on("data", (chunk) => output.push(String(chunk)));

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`The app stopped while starting:\n${output.join("")}`);
    try {
      // One of the few routes that answer without a session.
      const response = await fetch(`${APP_URL}/api/health`);
      if (response.ok) return { child, output };
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await stopApp({ child, output });
  throw new Error(`The app didn't answer at ${APP_URL} in time:\n${output.join("")}`);
}

/**
 * Removes the lock files Vite keeps in its cache to refuse a second server for
 * the same project. A server stopped by force leaves its file behind, and once
 * Windows gives its process id to another process, Vite takes the file for a
 * server still running and won't start. Only the tests use this cache.
 */
export function clearViteLock(cacheDir: string) {
  fs.rmSync(path.join(cacheDir, "lock"), { recursive: true, force: true });
}

/** Stops the app's whole process tree, as Ctrl+C or closing the terminal would. */
export async function stopApp(app: RunningApp) {
  const { child } = app;
  if (child.pid && child.exitCode === null) {
    if (isWindows) {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // Already gone.
      }
    }
  }
  // Wait until nothing listens on either port any more.
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (!(await listening(APP_API_PORT)) && !(await listening(APP_WEB_PORT))) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Something still listens on port ${APP_API_PORT} or ${APP_WEB_PORT} after the app was stopped`);
}

/** True when something accepts connections on the port, on 127.0.0.1 or ::1. */
export async function listening(port: number): Promise<boolean> {
  const tryHost = (host: string) =>
    new Promise<boolean>((resolve) => {
      const socket = net.connect({ port, host });
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => resolve(false));
    });
  return (await tryHost("127.0.0.1")) || (await tryHost("::1"));
}
