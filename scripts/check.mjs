#!/usr/bin/env node
// `npm run check`: every check the code must pass, one after the other.
//
// It runs them all, even after one fails, so a single run shows every problem,
// then prints a summary and exits non-zero if any failed.
//
//   node scripts/check.mjs           everything, end-to-end tests included (`npm run check`)
//   node scripts/check.mjs --quick   everything but the end-to-end tests (`npm run check:quick`)

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const quick = process.argv.includes("--quick");

const checks = [
  ["Set-up", "node scripts/dev.mjs --setup-only"],
  ["Prettier (frontend)", "npm run format:check --workspace frontend"],
  ["ESLint (frontend)", "npm run lint --workspace frontend"],
  ["ruff format (backend)", "uv run --frozen ruff format --check ."],
  ["ruff check (backend)", "uv run --frozen ruff check ."],
  ["tsc (frontend)", "npm run typecheck --workspace frontend"],
  ["ty (backend)", "uv run --frozen ty check"],
  ["gitleaks (repo)", "node scripts/gitleaks.mjs"],
  ["Vitest + coverage (frontend)", "npm run test:unit --workspace frontend"],
  ["pytest + coverage (backend)", "npm run test:api"],
  ...(quick ? [] : [["Playwright (end-to-end)", "npm run test:e2e"]]),
];

function run([name, command]) {
  console.log(`\n━━━ ${name}: ${command}\n`);
  const started = Date.now();
  // A shell, because npm is npm.cmd on Windows, which Node only starts through one.
  const result = spawnSync(command, { cwd: ROOT, stdio: "inherit", shell: true });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  return { name, passed: result.status === 0, seconds };
}

const results = checks.map(run);

console.log("\n━━━ Summary\n");
for (const { name, passed, seconds } of results) {
  console.log(`  ${passed ? "PASS" : "FAIL"}  ${name.padEnd(30)} ${seconds.padStart(6)} s`);
}
const failed = results.filter((result) => !result.passed);
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed.\n` : "\nEvery check passed.\n");
process.exit(failed.length ? 1 : 0);
