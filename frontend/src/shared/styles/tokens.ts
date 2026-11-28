import { useMemo } from "react";
import { useTheme } from "@/shared/theme";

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

/** The tokens' values, read again when the mode changes, so the charts follow the switch. */
export function useTokens<const N extends `--${string}`>(names: readonly N[]): Record<N, string> {
  // Compared by value, so a list written inline in a caller doesn't read the page again on every
  // render. The mode is part of the key, since the values change with it.
  const key = `${useTheme()}:${names.join(",")}`;
  return useMemo(() => {
    const list = key.slice(key.indexOf(":") + 1).split(",") as N[];
    return Object.fromEntries(list.map((name) => [name, readToken(name)])) as Record<N, string>;
  }, [key]);
}

/** `var(--name)`, for inline styles. */
export function cssVar(name: `--${string}`): string {
  return `var(${name})`;
}
