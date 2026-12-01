import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, setLanguage, setTheme, test } from "./fixtures";
import { showSignInScreen, signIn } from "./helpers/auth";
import { READY, SCREENS } from "./helpers/routes";
import { ROOT } from "./paths";

// Support for criteria 7, 8 and 11: a full-page screenshot of every screen, in
// both languages, at 1440 and 1280 px wide, and in dark mode in English at 1440 px,
// for the checks by eye, and the sign-in screen in both languages and both modes.
// They land in test-results/screens/. The fonts are checked
// against the spec's Fonts table.

const OUT = path.join(ROOT, "test-results", "screens");
const PAGES = [
  ...SCREENS.map((screen) => ({ path: screen.path, name: screen.path === "/" ? "dashboard" : screen.path.slice(1) })),
  { path: "/organizations/1", name: "organization" },
  { path: "/contacts/1", name: "contact" },
  { path: "/deals/1", name: "deal" },
];

test.describe.configure({ timeout: 180_000 });

const SETS = [
  ...[1440, 1280].flatMap((width) =>
    (["en", "es"] as const).map((lang) => ({ width, lang, theme: "light" as const, suffix: "" })),
  ),
  { width: 1440, lang: "en" as const, theme: "dark" as const, suffix: "-dark" },
];

for (const { width, lang, theme, suffix } of SETS) {
  const language = lang === "en" ? "English" : "Spanish";
  test(`screenshots at ${width} px in ${language}${theme === "dark" ? " in dark mode" : ""}`, async ({ page }) => {
    // The charts draw at once with reduced motion, so they're whole in the screenshots.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(READY)).toBeVisible();
    if (lang === "es") await setLanguage(page, "es");
    if (theme === "dark") await setTheme(page, "dark");
    for (const screen of PAGES) {
      await page.goto(screen.path);
      await expect(page.locator(READY)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, `${screen.name}-${lang}-${width}${suffix}.png`), fullPage: true });
    }
  });
}

test("screenshots of the sign-in screen in both languages and both modes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const theme of ["light", "dark"] as const) {
    for (const lang of ["en", "es"] as const) {
      // The language and mode are chosen while signed in, as a person would, and kept by the browser.
      await page.goto("/");
      await expect(page.locator(READY)).toBeVisible();
      await setLanguage(page, lang);
      await setTheme(page, theme);
      await showSignInScreen(page);
      await page.evaluate(() => document.fonts.ready);
      const suffix = theme === "dark" ? "-dark" : "";
      await page.screenshot({ path: path.join(OUT, `sign-in-${lang}-1440${suffix}.png`), fullPage: true });
      await signIn(page);
    }
  }
});

type Font = { family: string; size: string; weight: string; style?: string };

async function expectFont(locator: Locator, font: Font, what: string) {
  await expect(locator, what).toBeVisible();
  const style = await locator.evaluate((element) => {
    const s = getComputedStyle(element);
    return { family: s.fontFamily, size: s.fontSize, weight: s.fontWeight, style: s.fontStyle };
  });
  expect(style.family.split(",")[0].replace(/["']/g, "").trim(), `${what}: the font`).toBe(font.family);
  expect(style.size, `${what}: the size`).toBe(font.size);
  expect(style.weight, `${what}: the weight`).toBe(font.weight);
  expect(style.style, `${what}: the style`).toBe(font.style ?? "normal");
}

/** Every font face the page uses has loaded: none fell back to a system font. */
async function expectFontsLoaded(page: Page, fonts: Font[]) {
  await page.evaluate(() => document.fonts.ready);
  const faces = await page.evaluate(() =>
    [...document.fonts].map((face) => ({
      family: face.family.replace(/["']/g, ""),
      weight: face.weight,
      style: face.style,
      status: face.status,
    })),
  );
  for (const font of fonts) {
    const matching = faces.filter(
      (face) => face.family === font.family && face.weight === font.weight && face.style === (font.style ?? "normal"),
    );
    expect(matching.length, `a font face for ${JSON.stringify(font)}`).toBeGreaterThan(0);
    expect(
      matching.some((face) => face.status === "loaded"),
      `${font.family} ${font.weight} ${font.style ?? "normal"} has loaded`,
    ).toBe(true);
  }
  // Nothing failed to load.
  expect(faces.filter((face) => face.status === "error"), "font faces that failed to load").toEqual([]);
}

test("the fonts have loaded, with the spec's family, size and weight", async ({ page }) => {
  const title: Font = { family: "Instrument Sans", size: "28px", weight: "600" };
  const tileFigure: Font = { family: "JetBrains Mono", size: "36px", weight: "600" };
  const greeting: Font = { family: "Instrument Serif", size: "40px", weight: "400", style: "italic" };
  const cardValue: Font = { family: "JetBrains Mono", size: "17px", weight: "600" };

  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  await expectFont(page.getByRole("heading", { level: 1 }), title, "the page title");
  await expectFont(page.locator("[data-figure]").first(), tileFigure, "a tile's figure");
  await expectFont(page.getByText(/^Good (morning|afternoon|evening)$/), greeting, "the greeting");
  await expectFontsLoaded(page, [title, tileFigure, greeting]);

  await page.goto("/pipeline");
  await expect(page.locator(READY)).toBeVisible();
  const value = page.getByRole("article").first().locator(".num").first();
  await expectFont(value, cardValue, "a card's value");
  await expectFontsLoaded(page, [title, cardValue]);
});
