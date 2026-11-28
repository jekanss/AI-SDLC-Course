import type { Locator, Page } from "@playwright/test";
import { expect, setTheme, test } from "./fixtures";
import { READY } from "./helpers/routes";

// Criterion 2: the dark mode switch works and is remembered. The fixture checks
// every test for console errors, so a switch that logged one would fail here.

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const MIDNIGHT = "rgb(7, 59, 76)";

const background = (locator: Locator) => locator.evaluate((element) => getComputedStyle(element).backgroundColor);
const pageBackground = (page: Page) => background(page.locator("body"));
const sideMenu = (page: Page) => page.getByRole("navigation", { name: "Main menu" }).locator("xpath=..");
const darkSwitch = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const revenueLine = (page: Page) =>
  page.locator('[data-chart="revenue"] .recharts-area-curve').evaluate((path) => path.getAttribute("stroke"));

async function open(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(READY)).toBeVisible();
}

test("the app starts in light mode", async ({ page }) => {
  await open(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
  await expect(darkSwitch(page)).toHaveAttribute("aria-pressed", "false");
});

test("Dark mode turns the page dark and the panels black, and the side menu stays Midnight", async ({ page }) => {
  await open(page);
  await darkSwitch(page).click();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(darkSwitch(page)).toHaveAttribute("aria-pressed", "true");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  expect(await background(page.getByRole("region", { name: "Revenue won, month by month" }))).toBe(BLACK);
  expect(await background(sideMenu(page))).toBe(MIDNIGHT);
  expect(await page.locator("html").evaluate((html) => getComputedStyle(html).colorScheme)).toBe("dark");
});

test("the choice is kept after a reload, both ways", async ({ page }) => {
  await open(page);
  await setTheme(page, "dark");
  await page.reload();
  await expect(page.locator(READY)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(darkSwitch(page)).toHaveAttribute("aria-pressed", "true");
  expect(await pageBackground(page)).toBe(DARK_PAGE);

  await setTheme(page, "light");
  await page.reload();
  await expect(page.locator(READY)).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the switch works from the menu shrunk to icons", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Shrink the menu" }).click();
  await expect(page.getByRole("button", { name: "Expand the menu" })).toBeVisible();
  // Its name shows as a tooltip (a click closes it, so it's looked at first).
  await darkSwitch(page).hover();
  await expect(page.getByRole("tooltip")).toHaveText("Dark mode");
  await darkSwitch(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(darkSwitch(page)).toHaveAttribute("aria-pressed", "true");
});

test("the switch works with the keyboard, and the focus ring turns Sea Green", async ({ page }) => {
  await open(page);
  await darkSwitch(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Space");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // A button in the page, reached with the keyboard, shows the dark mode ring (decision 17).
  const newDeal = page.getByRole("button", { name: "New deal", exact: true }).first();
  await newDeal.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(newDeal).toBeFocused();
  expect(await newDeal.evaluate((button) => getComputedStyle(button).outlineColor)).toBe("rgb(6, 214, 160)");
});

test("a refresh in dark mode is dark before the app's code runs", async ({ page }) => {
  await open(page);
  await setTheme(page, "dark");

  // Hold back the app's code, so whatever shows comes from index.html and the stylesheet alone.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE);
  await expect(page.locator("#root")).toBeEmpty();

  release();
  await expect(page.locator(READY)).toBeVisible();
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});

test("charts, dialogs and messages follow the switch with no reload", async ({ page }) => {
  await open(page);
  expect(await revenueLine(page)).toBe("#05785a");
  await setTheme(page, "dark");
  await expect.poll(() => revenueLine(page)).toBe("#06d6a0");

  // The best month's label turns Sea Mist (decision 16), and the funnel's Negotiation band with it.
  const pill = page.locator('[data-chart="revenue"] rect[rx="12"]');
  expect(await pill.getAttribute("fill")).toBe("#cdd8db");
  // The current month's band is the page's own color.
  const band = page.locator('[data-chart="revenue"] .recharts-reference-area rect');
  expect(await band.getAttribute("fill")).toBe("#04232e");

  await page.getByRole("button", { name: "New deal", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await background(dialog)).toBe(BLACK);
  // The backdrop: black at 60% (spec, Components).
  expect(await background(page.locator('[class*="overlay"]').first())).toBe("rgba(0, 0, 0, 0.6)");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // A message, from logging an activity, stays Midnight with Sea Mist text, as in light mode.
  await page.getByRole("link", { name: "Contacts", exact: false }).first().click();
  await expect(page.locator(READY)).toBeVisible();
  await page.getByRole("table").getByRole("row").nth(1).getByRole("link").first().click();
  await expect(page.locator(READY)).toBeVisible();
  await page.getByRole("textbox", { name: /^Description/ }).fill("Checked dark mode.");
  await page.getByRole("button", { name: "Log activity", exact: true }).click();
  const message = page.getByRole("status").filter({ hasText: "Activity logged" }).first();
  await expect(message).toBeVisible();
  const toast = message.locator("xpath=ancestor::li[1]");
  expect(await background(toast)).toBe(MIDNIGHT);
  expect(await message.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(205, 216, 219)");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});
