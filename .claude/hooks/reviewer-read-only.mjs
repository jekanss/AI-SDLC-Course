#!/usr/bin/env node
// The reviewer subagent's PreToolUse hook: lets its shell run only commands that read.
//
// Claude Code can't limit a subagent's Bash to some commands through its tool list,
// so this hook checks each command. A command is allowed when every part of it
// (split on `;`, `&&`, `||`, `|`, `&` and new lines) starts with a program on the
// list below and uses none of that program's options that write or run something
// else. Writing to a file, command and process substitution, and setting variables
// are blocked; output can still be sent to /dev/null, and `2>&1` is fine.

import { readFileSync } from "node:fs";

const READ_ONLY_PROGRAMS = new Set([
  "cat",
  "cd",
  "cut",
  "diff",
  "echo",
  "file",
  "find",
  "git",
  "grep",
  "head",
  "ls",
  "pwd",
  "rg",
  "sort",
  "stat",
  "tail",
  "tr",
  "uniq",
  "wc",
]);

const READ_ONLY_GIT = new Set([
  "blame",
  "branch",
  "cat-file",
  "describe",
  "diff",
  "diff-tree",
  "for-each-ref",
  "grep",
  "log",
  "ls-files",
  "ls-tree",
  "merge-base",
  "name-rev",
  "rev-list",
  "rev-parse",
  "shortlog",
  "show",
  "status",
]);

// `git branch` only lists with these. Anything else (a name, -d, -m, -c) changes a branch.
const GIT_BRANCH_LISTING =
  /^(-a|-r|-v|-vv|-l|--all|--remotes|--list|--show-current|--verbose|--no-color|--color(=.*)?|--(no-)?(contains|merged)(=.*)?|--sort=.*|--format=.*)$/;

// Options that write a file or run another program.
const WRITING_OPTIONS = {
  find: /^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/,
  git: /^(--output(=.*)?|--ext-diff|--textconv|-O.*|--open-files-in-pager(=.*)?)$/,
  rg: /^--pre(-glob)?(=.*)?$/,
  sort: /^(-o.*|--output(=.*)?)$/,
};

// Output redirects that write nothing: `>/dev/null`, `2> /dev/null`, `2>&1`.
const HARMLESS_REDIRECT = /^\d?>>?\s*\/dev\/null(?![\w./-])|^\d?>&\d/;

class Denied extends Error {}

function deny(reason) {
  throw new Denied(reason);
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch (error) {
    // Exit code 2 blocks the tool: a call the hook can't read could be one that writes.
    console.error(`reviewer-read-only couldn't read the tool call, so it was blocked: ${error.message}`);
    process.exit(2);
  }
}

// Splits a command into its parts, each a list of words with their quotes taken off,
// the way a POSIX shell reads it.
class CommandReader {
  constructor(command) {
    this.command = command;
    this.parts = [[]];
    this.word = null;
    this.quote = null;
  }

  read() {
    for (this.i = 0; this.i < this.command.length; this.i++) {
      if (this.quote === "'") this.readSingleQuoted();
      else if (this.quote === '"') this.readDoubleQuoted();
      else this.readUnquoted();
    }
    if (this.quote) deny("The command has an unclosed quote.");
    this.endWord();
    return this.parts.filter((part) => part.length > 0);
  }

  get char() {
    return this.command[this.i];
  }

  get rest() {
    return this.command.slice(this.i);
  }

  add(text) {
    this.word = (this.word ?? "") + text;
  }

  endWord() {
    if (this.word !== null) this.parts.at(-1).push(this.word);
    this.word = null;
  }

  endPart() {
    this.endWord();
    this.parts.push([]);
  }

  addEscaped() {
    this.i++;
    if (this.i < this.command.length) this.add(this.char);
  }

  readSingleQuoted() {
    if (this.char === "'") this.quote = null;
    else this.add(this.char);
  }

  readDoubleQuoted() {
    this.denySubstitution();
    if (this.char === '"') this.quote = null;
    else if (this.char === "\\") this.addEscaped();
    else this.add(this.char);
  }

  readUnquoted() {
    this.denySubstitution();
    const { char } = this;
    if (char === "'" || char === '"') {
      this.quote = char;
      this.add("");
    } else if (char === "\\") this.addEscaped();
    else if (char === "\n" || char === ";" || char === "|" || char === "&") this.readSeparator();
    else if (/\s/.test(char)) this.endWord();
    else if (char === "<") this.readInputRedirect();
    else if (char === ">" || (this.word === null && /\d/.test(char) && this.command[this.i + 1] === ">")) {
      this.readOutputRedirect();
    } else this.add(char);
  }

  denySubstitution() {
    if (this.char === "`" || this.rest.startsWith("$(") || this.rest.startsWith(">(")) {
      deny("Command substitution can run any command, so the reviewer can't use it.");
    }
  }

  readSeparator() {
    // `||` and `&&` are one separator, as `|` and `&` are.
    if ((this.char === "|" || this.char === "&") && this.command[this.i + 1] === this.char) this.i++;
    this.endPart();
  }

  readInputRedirect() {
    if (this.command[this.i + 1] === "(") deny("Process substitution can run any command, so the reviewer can't use it.");
    // Reading a file in is fine: the file's name stays as the next word.
    this.endWord();
  }

  readOutputRedirect() {
    const redirect = this.rest.match(HARMLESS_REDIRECT);
    if (!redirect) deny("The reviewer can't write files, so output can only be redirected to /dev/null.");
    this.endWord();
    this.i += redirect[0].length - 1;
  }
}

function checkGit(args) {
  const subcommandAt = args.findIndex((arg) => !arg.startsWith("-"));
  const subcommand = args[subcommandAt];
  // Options before the subcommand, such as -c or -C, can change what git runs.
  if (args.slice(0, Math.max(subcommandAt, 0)).some((arg) => arg !== "--no-pager")) {
    deny("The reviewer can't put options before git's subcommand, apart from --no-pager.");
  }
  if (!READ_ONLY_GIT.has(subcommand)) deny(`\`git ${subcommand ?? ""}\` can change the repository, and the reviewer only reads.`);
  if (subcommand === "branch" && args.slice(subcommandAt + 1).some((arg) => !GIT_BRANCH_LISTING.test(arg))) {
    deny("The reviewer can only list branches, not create, rename or delete them.");
  }
}

function checkPart([program, ...args]) {
  if (/^\w+=/.test(program)) deny("Setting a variable before a command can change what it runs, so the reviewer can't do it.");
  const name = program.split(/[\\/]/).pop().replace(/\.exe$/i, "");
  if (!READ_ONLY_PROGRAMS.has(name)) deny(`\`${name}\` isn't on the reviewer's list of commands that only read.`);
  const writing = WRITING_OPTIONS[name];
  const option = writing && args.find((arg) => writing.test(arg));
  if (option) deny(`\`${name} ${option}\` writes a file or runs another program, and the reviewer only reads.`);
  if (name === "git") checkGit(args);
}

function checkCommand(command) {
  const parts = new CommandReader(command).read();
  if (parts.length === 0) deny("The command is empty.");
  parts.forEach(checkPart);
}

const { tool_name: tool, tool_input: toolInput = {} } = readInput();

if (tool === "Bash" || tool === "PowerShell") {
  try {
    checkCommand(String(toolInput.command ?? ""));
  } catch (error) {
    if (!(error instanceof Denied)) {
      // Exit code 2 blocks the tool: a command the hook couldn't check could be one that writes.
      console.error(`reviewer-read-only couldn't check the command, so it was blocked: ${error.message}`);
      process.exit(2);
    }
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `${error.message} The reviewer only reads: use git diff, git log, git show, git grep, grep, or the Read, Grep and Glob tools.`,
        },
      }),
    );
  }
}
