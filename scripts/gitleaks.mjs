#!/usr/bin/env node
// Looks for secrets with gitleaks (`npm run check` runs it).
//
// gitleaks is a Go program with no npm or Python package, so this script
// downloads the pinned release for this computer once, checks it against the
// SHA-256 sums published with that release, and keeps it in node_modules/.cache.
//
// It scans twice:
//   - every commit in the git history, so a secret that was committed and then
//     deleted is still found
//   - the files on disk, so a secret is found before it is committed. The rules
//     in .gitleaks.toml leave out the git-ignored .env, where secrets belong, and
//     the folders of installed packages and build output.
//
//   node scripts/gitleaks.mjs            both scans (`npm run check`)
//   node scripts/gitleaks.mjs --staged   only the changes about to be committed (the pre-commit hook)

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = "8.30.1";
const CACHE = path.join(ROOT, "node_modules", ".cache", "gitleaks", VERSION);
const isWindows = process.platform === "win32";

// From gitleaks_8.30.1_checksums.txt on the release page.
const SHA256 = {
  darwin_arm64: "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
  darwin_x64: "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
  linux_arm64: "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
  linux_x64: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
  windows_arm64: "b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f",
  windows_x64: "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e",
};

function fail(message) {
  console.error(`\n[gitleaks] ${message}\n`);
  process.exit(1);
}

function platformName() {
  const os = { darwin: "darwin", linux: "linux", win32: "windows" }[process.platform];
  const cpu = { arm64: "arm64", x64: "x64" }[process.arch];
  const name = `${os}_${cpu}`;
  if (!SHA256[name]) fail(`There is no gitleaks ${VERSION} download for ${process.platform} on ${process.arch}.`);
  return name;
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) fail(`Couldn't download ${url}: ${response.status} ${response.statusText}`);
  return Buffer.from(await response.arrayBuffer());
}

function extract(archive) {
  // Windows' own tar.exe opens zip files, and Git for Windows' tar, which may come
  // first on the PATH, doesn't.
  const tar = isWindows ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar";
  const result = spawnSync(tar, ["-xf", archive, "-C", CACHE], { stdio: "inherit" });
  if (result.error || result.status !== 0) fail(`Couldn't unpack ${archive}.`);
}

async function install() {
  const binary = path.join(CACHE, isWindows ? "gitleaks.exe" : "gitleaks");
  if (existsSync(binary)) return binary;

  const name = platformName();
  const file = `gitleaks_${VERSION}_${name}.${isWindows ? "zip" : "tar.gz"}`;
  console.log(`[gitleaks] Downloading gitleaks ${VERSION}. This happens on the first run only.`);
  const bytes = await download(`https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${file}`);
  const sum = createHash("sha256").update(bytes).digest("hex");
  if (sum !== SHA256[name]) fail(`${file} doesn't match its published SHA-256 sum, so it wasn't used.`);

  mkdirSync(CACHE, { recursive: true });
  const archive = path.join(CACHE, file);
  writeFileSync(archive, bytes);
  extract(archive);
  rmSync(archive);
  if (!existsSync(binary)) fail(`${file} didn't contain ${path.basename(binary)}.`);
  return binary;
}

function scan(binary, args) {
  const config = path.join(ROOT, ".gitleaks.toml");
  const result = spawnSync(binary, [...args, "--config", config, "--redact", "--no-banner"], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (result.error) fail(`Couldn't run gitleaks: ${result.error.message}`);
  return result.status === 0;
}

const binary = await install();
if (process.argv.includes("--staged")) {
  if (!scan(binary, ["git", ".", "--pre-commit", "--staged"])) fail("gitleaks found secrets in the staged changes. Move them to .env.");
} else {
  const historyIsClean = scan(binary, ["git", "."]);
  const filesAreClean = scan(binary, ["dir", "."]);
  if (!historyIsClean || !filesAreClean) fail("gitleaks found secrets. Move them to .env and out of the git history.");
}
