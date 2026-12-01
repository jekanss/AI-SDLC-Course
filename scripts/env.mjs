#!/usr/bin/env node
// Loads `.env`, the only place on a computer that holds Supabase's settings.
// Nothing in the backend reads `.env`: only the commands that need Supabase
// (`npm run dev`, `npm start` and `npm run seed`) load it, through this file,
// so the tests never see the settings (decision 20).
//
//   node scripts/env.mjs <command> [args...]   loads `.env`, then runs the command with it
//   import { loadEnv, missingSettings } from "./env.mjs"
//
// A setting already in the environment wins over the one in `.env`, so a
// command can still be pointed elsewhere, or given an empty setting on purpose.
// It uses Node's own `.env` parser, so it adds no dependency.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ENV_FILE = path.join(ROOT, ".env");

/** The settings that connect Accountable to Supabase (docs/specs/deployment.md). */
export const SUPABASE_SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

/** Adds the settings in `file` to `env`, keeping any `env` already has. Returns `env`. */
export function loadEnv(file = ENV_FILE, env = process.env) {
  if (!existsSync(file)) return env;
  const settings = parseEnv(readFileSync(file, "utf8"));
  for (const [name, value] of Object.entries(settings)) {
    if (!(name in env)) env[name] = value;
  }
  return env;
}

/** The Supabase settings `env` lacks or has empty, in order. */
export function missingSettings(env = process.env) {
  return SUPABASE_SETTINGS.filter((name) => !env[name]?.trim());
}

/** Says which settings are missing, and what that means. */
export function describeMissing(missing) {
  return (
    `.env doesn't set ${missing.join(", ")}.\n` +
    "Copy .env.example to .env and fill in each one from Supabase's dashboard,\n" +
    "or run `npm run dev:local` to try the app on this computer without Supabase."
  );
}

function runWithEnv([command, ...commandArgs]) {
  if (!command) {
    console.error("Usage: node scripts/env.mjs <command> [args...]");
    process.exit(2);
  }
  const env = loadEnv();
  const missing = missingSettings(env);
  if (missing.length > 0) {
    const local = missing.includes("DATABASE_URL") ? " This uses the local SQLite file." : "";
    console.log(`[accountable] .env doesn't set ${missing.join(", ")}.${local}`);
  }
  const result = spawnSync(command, commandArgs, { cwd: ROOT, stdio: "inherit", env });
  if (result.error) {
    console.error(`[accountable] Couldn't run ${command}: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runWithEnv(process.argv.slice(2));
}
