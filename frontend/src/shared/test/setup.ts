import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { i18n } from "@/shared/i18n";

// jsdom lacks these, and Radix, Recharts and dnd-kit use them.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof Element !== "undefined") {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
  window.scrollTo = () => undefined;
}

const inBrowser = typeof window !== "undefined";

beforeEach(async () => {
  if (!inBrowser) return;
  localStorage.clear();
  // Every test starts in light mode, as the app does.
  delete document.documentElement.dataset.theme;
  await i18n.changeLanguage("en");
  localStorage.clear();
});

afterEach(() => {
  if (inBrowser) cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
