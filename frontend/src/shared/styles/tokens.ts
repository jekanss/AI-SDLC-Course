import { useMemo } from "react";

/**
 * Reads token values from the page, so Recharts and the SVG pictures take their
 * colors from tokens.css like everything else.
 *
 * In jsdom the stylesheet isn't loaded, and every value comes back empty.
 */
export function readToken(name: `--${string}`): string {
  if (typeof document === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function useTokens<const N extends `--${string}`>(names: readonly N[]): Record<N, string> {
  // Compared by value, so a list written inline in a caller doesn't read the page again on every render.
  const key = names.join(",");
  return useMemo(
    () => Object.fromEntries(key.split(",").map((name) => [name, readToken(name as N)])) as Record<N, string>,
    [key],
  );
}

/** `var(--name)`, for inline styles. */
export function cssVar(name: `--${string}`): string {
  return `var(${name})`;
}
