import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setTheme } from "@/shared/theme";
import { useTokens } from "./tokens";

const html = () => document.documentElement;

afterEach(() => {
  html().style.removeProperty("--chart-revenue-line");
});

describe("useTokens", () => {
  it("reads the values again after the mode changes", () => {
    // jsdom doesn't load tokens.css, so the values are set on html as the stylesheet would.
    html().style.setProperty("--chart-revenue-line", "#05785a");
    const { result } = renderHook(() => useTokens(["--chart-revenue-line"]));
    expect(result.current["--chart-revenue-line"]).toBe("#05785a");

    html().style.setProperty("--chart-revenue-line", "#06d6a0");
    act(() => setTheme("dark"));
    expect(result.current["--chart-revenue-line"]).toBe("#06d6a0");

    html().style.setProperty("--chart-revenue-line", "#05785a");
    act(() => setTheme("light"));
    expect(result.current["--chart-revenue-line"]).toBe("#05785a");
  });

  it("doesn't read the page again while the mode and the names stay the same", () => {
    html().style.setProperty("--chart-revenue-line", "#05785a");
    const { result, rerender } = renderHook(() => useTokens(["--chart-revenue-line"]));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
