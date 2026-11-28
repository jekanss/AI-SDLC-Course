/**
 * tokens.css read as text, for the tests that check its values. Each mode's
 * block is read on its own, since the dark block reuses the light names.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const TOKENS_CSS = join(__dirname, "..", "styles", "tokens.css");

export type Mode = "light" | "dark";

const SELECTORS: Record<Mode, string> = { light: ":root", dark: '[data-theme="dark"]' };

/** The text inside the first `selector { … }` block. The blocks hold no braces of their own. */
function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`tokens.css has no ${selector} block`);
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}

/** Each token's value in one mode, as written (lowercase hex in this file). */
export function tokenValues(mode: Mode): Map<string, string> {
  const css = readFileSync(TOKENS_CSS, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const text = block(css, SELECTORS[mode]);
  return new Map([...text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

/** True for a value that holds a color: a hex value or a color function, shadows included. */
export function holdsColor(value: string): boolean {
  return /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/.test(value);
}
