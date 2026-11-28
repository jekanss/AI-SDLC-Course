#!/usr/bin/env node
// Claude Code's PreToolUse hook: blocks any change to .env, where the secrets are.
//
// The file tools are blocked for .env and .env.* (.env.example stays editable).
// A shell command can write a file in too many ways to tell a write from a read,
// so any shell command that names one of those files is blocked.

import { readFileSync } from "node:fs";

const FILE_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
const SHELL_TOOLS = new Set(["Bash", "PowerShell"]);

function isEnvFile(file) {
  const name = String(file ?? "").split(/[\\/]/).pop();
  return /^\.env(\..+)?$/.test(name) && name !== ".env.example";
}

// `.env` or `.env.local` as a path of its own, not `.env.example`, `.envrc` or `process.env.X`.
const ENV_IN_COMMAND = /(^|[^\w.-])\.env(\.(?!example(?![\w.-]))[\w.-]+)?(?![\w.-])/;

function deny(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
    }),
  );
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch (error) {
    // Exit code 2 blocks the tool: a call the hook can't read could be one to .env.
    console.error(`protect-env couldn't read the tool call, so it was blocked: ${error.message}`);
    process.exit(2);
  }
}

const { tool_name: tool, tool_input: toolInput = {} } = readInput();

if (FILE_TOOLS.has(tool) && isEnvFile(toolInput.file_path ?? toolInput.notebook_path)) {
  deny(".env holds the secrets and is changed only by its owner. Ask the user to change it.");
} else if (SHELL_TOOLS.has(tool) && ENV_IN_COMMAND.test(String(toolInput.command ?? ""))) {
  deny("This command names .env, which holds the secrets and is changed only by its owner. Ask the user instead.");
}
