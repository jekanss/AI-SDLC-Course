#!/usr/bin/env node
// The one command: `npm run dev`.
//
// It checks Supabase's settings in `.env`, installs whatever is missing, runs
// the migrations and seeds the database if it has no records yet, builds the
// frontend, starts the API and the web server, and opens the browser. It uses
// Node's built-in modules only, because it runs before `npm install`.
//
// The web server serves the built frontend (`vite preview`), so every screen
// loads in under a second: Vite's dev server sends each of some 200 modules
// separately, which took over a second on each refresh (plan, risk 6).
//
//   node scripts/dev.mjs               set up, build, start both servers, open the browser
//   node scripts/dev.mjs --no-open     the same, without opening the browser
//   node scripts/dev.mjs --hot         Vite's dev server instead of the build, which
//                                      reloads as the code changes (`npm run dev:hot`)
//   node scripts/dev.mjs --local       local sign-in and the SQLite file, never Supabase
//                                      (`npm run dev:local`)
//   node scripts/dev.mjs --serve       one FastAPI server serving the API and the built
//                                      frontend, the way Render runs it (`npm start`)
//   node scripts/dev.mjs --setup-only  installs the packages only, without the settings
//                                      (used before `npm test` and `npm run seed`)
//
// Without --local or --setup-only, it stops when `.env` lacks one of Supabase's
// settings, and names each one missing.
//
// It reads ACCOUNTABLE_API_PORT, ACCOUNTABLE_WEB_PORT, ACCOUNTABLE_DB_PATH and
// ACCOUNTABLE_VITE_OUT_DIR, so the tests can run it on ports, a database and a
// build folder of their own.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { describeMissing, loadEnv, missingSettings, SUPABASE_SETTINGS } from "./env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FRONTEND = path.join(ROOT, "frontend");
const isWindows = process.platform === "win32";
const args = new Set(process.argv.slice(2));
const setupOnly = args.has("--setup-only");
const noOpen = args.has("--no-open");
const hot = args.has("--hot");
const local = args.has("--local");
const serve = args.has("--serve");
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000);
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173);
const appUrl = `http://localhost:${serve ? apiPort : webPort}`;

function say(message) {
  console.log(`[accountable] ${message}`);
}

function fail(message) {
  console.error(`\n[accountable] ${message}\n`);
  process.exit(1);
}

// ---------------------------------------------------------------- prerequisites

function checkNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    fail(
      `Accountable needs Node.js 24 or later, and this computer has ${process.version}.\n` +
        "Install the current LTS version from https://nodejs.org, then run `npm run dev` again.",
    );
  }
}

function checkUv() {
  const result = spawnSync("uv", ["--version"], { stdio: "ignore" });
  if (result.error || result.status !== 0) {
    const how = isWindows
      ? 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"'
      : "curl -LsSf https://astral.sh/uv/install.sh | sh";
    fail(
      "Accountable needs uv, which runs its Python backend, and it isn't on this computer's PATH.\n" +
        `Install it with:\n\n    ${how}\n\n` +
        "Then open a new terminal and run `npm run dev` again.\n" +
        "More ways to install it: https://docs.astral.sh/uv/getting-started/installation/",
    );
  }
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { cwd: ROOT, stdio: "inherit", ...options });
  if (result.error) fail(`Couldn't run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`\`${[command, ...commandArgs].join(" ")}\` stopped with an error.`);
}

function setUp() {
  checkNode();
  checkUv();
  if (!existsSync(path.join(ROOT, "node_modules"))) {
    say("Installing the JavaScript packages. This happens on the first run only.");
    // npm is npm.cmd on Windows, which Node only starts through a shell.
    if (isWindows) run("npm install", [], { shell: true });
    else run("npm", ["install"]);
  }
  say("Checking the Python packages.");
  run("uv", ["sync", "--frozen"]);
}

// ---------------------------------------------------------------- settings

/**
 * The environment the API and the seed get. Locally, Supabase's settings are
 * emptied, so nothing can reach Supabase whatever the shell or `.env` holds.
 * Otherwise `.env` is loaded, and every setting must be there.
 */
function appEnvironment() {
  if (local) {
    const emptied = Object.fromEntries(SUPABASE_SETTINGS.map((name) => [name, ""]));
    return { ...process.env, ...emptied, ACCOUNTABLE_AUTH: "local" };
  }
  const env = loadEnv(undefined, { ...process.env });
  const missing = missingSettings(env);
  if (missing.length > 0) fail(describeMissing(missing));
  return env;
}

function prepareDatabase(env) {
  say(local ? "Checking the local database." : "Checking the database on Supabase.");
  const seedArgs = ["run", "--frozen", "python", "-m", "backend.seed", "--if-missing"];
  run("uv", local ? [...seedArgs, "--local"] : seedArgs, { env: { ...env, PYTHONUNBUFFERED: "1" } });
}

// ---------------------------------------------------------------- ports

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", (err) => {
      // No IPv6 on this computer: nothing can be listening there.
      resolve(err.code === "EADDRNOTAVAIL" || err.code === "EAFNOSUPPORT");
    });
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen({ port, host, exclusive: true });
  });
}

async function portIsFree(port) {
  return (await canListen(port, "127.0.0.1")) && (await canListen(port, "::1"));
}

function programOnPort(port) {
  try {
    if (isWindows) {
      const netstat = spawnSync("netstat", ["-ano"], { encoding: "utf8" });
      const line = netstat.stdout
        .split(/\r?\n/)
        .find((l) => /LISTENING/i.test(l) && new RegExp(`:${port}\\s`).test(l));
      const pid = line?.trim().split(/\s+/).pop();
      if (!pid) return null;
      const tasklist = spawnSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], {
        encoding: "utf8",
      });
      const name = tasklist.stdout.split(",")[0]?.replace(/"/g, "").trim();
      return name ? `${name} (process ${pid})` : `process ${pid}`;
    }
    const lsof = spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fpc"], {
      encoding: "utf8",
    });
    const pid = lsof.stdout.match(/^p(\d+)/m)?.[1];
    const name = lsof.stdout.match(/^c(.+)$/m)?.[1];
    if (!pid) return null;
    return name ? `${name} (process ${pid})` : `process ${pid}`;
  } catch {
    return null;
  }
}

async function checkPorts() {
  const ports = serve
    ? [[apiPort, "Accountable"]]
    : [
        [apiPort, "the API"],
        [webPort, "the web server"],
      ];
  for (const [port, what] of ports) {
    if (!(await portIsFree(port))) {
      const program = programOnPort(port);
      fail(
        `Port ${port}, which ${what} needs, is already in use` +
          (program ? ` by ${program}.` : ".") +
          "\nClose that program (or the other copy of Accountable) and run `npm run dev` again.",
      );
    }
  }
}

// ---------------------------------------------------------------- servers

const children = [];
let stopping = false;

function prefixLines(stream, label, write) {
  const lines = readline.createInterface({ input: stream });
  lines.on("line", (line) => write(`${label} ${line}\n`));
}

function start(label, command, commandArgs, cwd, env) {
  const child = spawn(command, commandArgs, {
    cwd,
    env: { ...env, PYTHONUNBUFFERED: "1", FORCE_COLOR: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    // Elsewhere than Windows, each server leads a process group of its own,
    // so stopping the group stops everything it started.
    detached: !isWindows,
    windowsHide: true,
  });
  prefixLines(child.stdout, label, (text) => process.stdout.write(text));
  prefixLines(child.stderr, label, (text) => process.stderr.write(text));
  child.on("exit", (code, signal) => {
    if (!stopping) {
      say(`${label} stopped (${signal ?? `exit code ${code}`}), so Accountable is stopping too.`);
      stopAll(code || 1);
    }
  });
  children.push(child);
  return child;
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  try {
    if (isWindows) {
      // Stopping a parent doesn't stop its children on Windows: /T takes the whole tree.
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch {
    // Already gone.
  }
}

function stopAll(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) killTree(child);
  process.exit(exitCode);
}

async function waitFor(url, deadline) {
  while (Date.now() < deadline) {
    if (stopping) return false;
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

async function waitForApp(timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  // The API first, so Vite's proxy doesn't log errors while it starts,
  // then the same call through Vite, which is what the browser will use.
  // The health check is one of the few calls that need no session.
  return (
    (await waitFor(`http://127.0.0.1:${apiPort}/api/health`, deadline)) &&
    (await waitFor(`${appUrl}/api/health`, deadline))
  );
}

function openBrowser(url) {
  const [command, commandArgs] = isWindows
    ? ["cmd", ["/c", "start", '""', url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  const child = spawn(command, commandArgs, { stdio: "ignore", detached: true, windowsHide: true });
  child.on("error", () => say(`Open ${url} in your browser.`));
  child.unref();
}

async function main() {
  if (setupOnly) {
    setUp();
    return;
  }
  // Before installing anything, so a missing setting is the first thing said.
  const env = appEnvironment();
  setUp();
  // `npm start` doesn't seed: the API runs the migrations as it starts, as on Render.
  if (!serve) prepareDatabase(env);
  await checkPorts();

  process.on("SIGINT", () => stopAll(0));
  process.on("SIGTERM", () => stopAll(0));
  process.on("SIGHUP", () => stopAll(0));

  // Vite runs through node directly, not `npm run`, so no `cmd` asks
  // "Terminate batch job (Y/N)?" on Ctrl+C.
  const require = createRequire(path.join(FRONTEND, "package.json"));
  const viteBin = path.join(path.dirname(require.resolve("vite/package.json")), "bin", "vite.js");
  if (!hot) {
    say("Building the frontend.");
    const build = spawnSync(process.execPath, [viteBin, "build", "--logLevel", "warn"], {
      cwd: FRONTEND,
      stdio: "inherit",
    });
    if (build.status !== 0) fail("The frontend didn't build. The error is above.");
  }

  const apiArgs = ["run", "--frozen", "uvicorn", "backend.main:app"];
  apiArgs.push("--host", "127.0.0.1", "--port", String(apiPort));
  if (serve) {
    say(`Starting Accountable on port ${apiPort}, serving the API and the built frontend.`);
    start("[app]", "uv", apiArgs, ROOT, { ...env, ACCOUNTABLE_SERVE_FRONTEND: "1" });
  } else {
    say(`Starting the API on port ${apiPort} and the web server on port ${webPort}.`);
    start("[api]", "uv", apiArgs, ROOT, env);
    start("[web]", process.execPath, hot ? [viteBin] : [viteBin, "preview"], FRONTEND, process.env);
  }

  if (await waitForApp()) {
    say(`Accountable is running at ${appUrl}. Press Ctrl+C to stop it.`);
    // `npm start` opens nothing, as on Render.
    if (!noOpen && !serve) openBrowser(appUrl);
  } else if (!stopping) {
    say(`The app didn't answer at ${appUrl} in time.`);
    stopAll(1);
  }
}

main().catch((err) => {
  console.error(err);
  stopAll(1);
});
