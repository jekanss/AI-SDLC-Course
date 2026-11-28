/**
 * Light or dark mode. The page's `html` element carries `data-theme="dark"` in
 * dark mode, and tokens.css holds the values for each. The inline script in
 * index.html sets it from local storage before the first paint; from then on
 * the attribute is the current mode.
 */
import { useSyncExternalStore } from "react";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Also written in index.html's inline script (a test checks they agree). */
export const THEME_STORAGE_KEY = "accountable.theme";

/** The stored choice, or light. */
export function readStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be switched off; the choice then lasts until a refresh.
  }
  for (const listener of listeners) listener();
}

/** The current mode, re-rendering when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "light");
}
