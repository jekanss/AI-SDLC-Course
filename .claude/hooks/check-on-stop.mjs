#!/usr/bin/env node
// Claude Code's Stop hook: runs `npm run check:quick` when the agent finishes a
// turn, and sends what failed back to it to fix.
//
// It blocks once only. When the agent stops again after fixing, Claude Code
// marks the turn with `stop_hook_active`, and the hook lets it stop, so it can
// never loop. The code is checked again at the end of the next turn.
//
// A turn that changed nothing since the last run that passed isn't checked
// again: the same code gives the same result.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PASSED = path.join(ROOT, "node_modules", ".cache", "check-quick", "passed");
const MAX_CHARS_PER_CHECK = 4000;

function git(...args) {
  return spawnSync("git", args, { cwd: ROOT, encoding: "buffer", maxBuffer: 256 * 1024 * 1024 }).stdout;
}

// The commit, the changes to tracked files and every untracked file's contents.
function fingerprint() {
  const hash = createHash("sha256");
  hash.update(git("rev-parse", "HEAD"));
  hash.update(git("diff", "HEAD", "--binary"));
  const untracked = git("ls-files", "--others", "--exclude-standard", "-z").toString().split("\0").filter(Boolean);
  for (const file of untracked) {
    hash.update(file);
    if (existsSync(path.join(ROOT, file))) hash.update(readFileSync(path.join(ROOT, file)));
  }
  return hash.digest("hex");
}

function lastPassed() {
  return existsSync(PASSED) ? readFileSync(PASSED, "utf8") : "";
}

function remember(print) {
  mkdirSync(path.dirname(PASSED), { recursive: true });
  writeFileSync(PASSED, print);
}

// The output of each failed check, from the sections check.mjs prints ("━━━ name: command").
function failures(output) {
  const plain = output.replace(/\x1b\[[0-9;]*m/g, "");
  const failed = [...plain.matchAll(/^ {2}FAIL {2}(.+?)\s{2,}[\d.]+ s$/gm)].map((match) => match[1].trim());
  const sections = plain.split(/^━━━ /m);
  const details = failed.map((name) => {
    const section = sections.find((text) => text.startsWith(`${name}:`)) ?? "";
    const text = section.length > MAX_CHARS_PER_CHECK ? `…${section.slice(-MAX_CHARS_PER_CHECK)}` : section;
    return `### ${name}\n${text.trim()}`;
  });
  return { failed, details: details.join("\n\n") };
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const print = fingerprint();
if (print === lastPassed()) process.exit(0);

const result = spawnSync("npm run check:quick", {
  cwd: ROOT,
  shell: true,
  encoding: "utf8",
  maxBuffer: 256 * 1024 * 1024,
});
if (result.status === 0) {
  remember(print);
  process.exit(0);
}

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
const { failed, details } = failures(output);
const reason =
  `\`npm run check:quick\` failed (${failed.join(", ") || "see the output"}). ` +
  "Fix the code, never by weakening a rule, and run it again before you finish.\n\n" +
  (details || output.slice(-MAX_CHARS_PER_CHECK));
console.log(
  JSON.stringify({
    decision: "block",
    reason,
    systemMessage: `npm run check:quick failed: ${failed.join(", ")}. Sent back to Claude to fix.`,
  }),
);
