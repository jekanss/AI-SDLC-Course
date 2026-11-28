import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { readStoredTheme, setTheme, THEME_STORAGE_KEY, useTheme } from ".";

const html = () => document.documentElement;

describe("the stored mode", () => {
  it("is light with nothing stored, or with an unknown value", () => {
    expect(readStoredTheme()).toBe("light");
    localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readStoredTheme()).toBe("light");
  });

  it("is dark when dark is stored", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readStoredTheme()).toBe("dark");
  });

  it("is light when local storage is switched off", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage is off");
    });
    expect(readStoredTheme()).toBe("light");
  });
});

describe("setTheme", () => {
  it("dark sets data-theme on html and stores it", () => {
    setTheme("dark");
    expect(html()).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("light removes the attribute and stores light", () => {
    setTheme("dark");
    setTheme("light");
    expect(html()).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("still switches the page when local storage is switched off", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is off");
    });
    expect(() => setTheme("dark")).not.toThrow();
    expect(html()).toHaveAttribute("data-theme", "dark");
  });
});

describe("useTheme", () => {
  it("starts light and re-renders on a change", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current).toBe("light");
    act(() => setTheme("dark"));
    expect(result.current).toBe("dark");
    act(() => setTheme("light"));
    expect(result.current).toBe("light");
  });
});

describe("index.html's inline script", () => {
  const page = readFileSync(join(__dirname, "..", "..", "..", "index.html"), "utf8");
  const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

  /** Runs the script as the browser would on a refresh, from a page with no attribute. */
  function runScript() {
    delete html().dataset.theme;
    new Function(inline[0])();
  }

  it("is the only inline script, and comes before the app's module", () => {
    expect(inline).toHaveLength(1);
    expect(page.indexOf("<script>")).toBeLessThan(page.indexOf('<script type="module"'));
    expect(page.indexOf("<script>")).toBeLessThan(page.indexOf("</head>"));
  });

  it("reads the store's key", () => {
    expect(inline[0]).toContain(`"${THEME_STORAGE_KEY}"`);
  });

  for (const stored of ["dark", "light", null] as const) {
    it(`sets the same attribute as the store, with ${stored ?? "nothing"} stored`, () => {
      if (stored) setTheme(stored);
      const expected = html().getAttribute("data-theme");
      runScript();
      expect(html().getAttribute("data-theme")).toBe(expected);
      expect(readStoredTheme()).toBe(stored ?? "light");
    });
  }

  it("leaves the page light when local storage is switched off", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage is off");
    });
    expect(runScript).not.toThrow();
    expect(html()).not.toHaveAttribute("data-theme");
  });
});
