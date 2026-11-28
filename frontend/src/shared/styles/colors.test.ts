// @vitest-environment node
/**
 * tokens.css is the only place a color is written, and every token the code
 * uses is defined there.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { holdsColor, tokenValues } from "@/shared/test/tokenSheet";

const SRC = join(__dirname, "..", "..");
const TOKENS = join(__dirname, "tokens.css");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.(tsx?|module\.css)$/.test(entry.name) || entry.name === "global.css" ? [path] : [];
  });
}

/** Comments are left out, so a comment may name a color. */
function code(path: string) {
  return readFileSync(path, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

function definedTokens(): Map<string, string> {
  const css = readFileSync(TOKENS, "utf8");
  return new Map([...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

// Tests compare against the spec's colors, so they are left out.
const sources = files(SRC).filter((path) => path !== TOKENS && !/\.test\.tsx?$/.test(path));

describe("colors", () => {
  it("are written only in tokens.css", () => {
    const found: string[] = [];
    for (const path of sources) {
      const text = code(path);
      const hex = [...text.matchAll(/(?<![\w&-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)];
      const functions = [...text.matchAll(/\b(?:rgba?|hsla?)\(/g)];
      for (const match of [...hex, ...functions]) found.push(`${relative(SRC, path)}: ${match[0]}`);
    }
    expect(found).toEqual([]);
  });

  it("come from tokens that are defined", () => {
    const defined = definedTokens();
    const missing: string[] = [];
    for (const path of sources) {
      const text = code(path);
      const used = [
        ...[...text.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((m) => m[1]),
        // Names handed to useTokens(), readToken() and cssVar().
        ...[...text.matchAll(/["'`](--[a-z0-9-]+)["'`]/g)].map((m) => m[1]),
      ];
      for (const name of used) {
        if (name.startsWith("--radix-") || name.startsWith("--rdp-")) continue;
        if (!defined.has(name)) missing.push(`${relative(SRC, path)}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("have a dark value for every color and shadow token, and the dark set holds nothing else", () => {
    const light = [...tokenValues("light")].filter(([, value]) => holdsColor(value)).map(([name]) => name);
    const dark = [...tokenValues("dark").keys()];
    expect(dark.toSorted()).toEqual(light.toSorted());
  });

  it("change with the mode only in tokens.css: no other stylesheet has a [data-theme] rule", () => {
    const sheets = sources.filter((path) => path.endsWith(".css"));
    const found = sheets.filter((path) => /\[data-theme/.test(code(path))).map((path) => relative(SRC, path));
    expect(found).toEqual([]);
  });
});
