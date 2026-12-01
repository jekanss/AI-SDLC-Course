import type { Page } from "@playwright/test";
import { expect, setLanguage, setTheme, test } from "./fixtures";
import { SAM, showSignInScreen, signInForm } from "./helpers/auth";
import { expectNoViolations, expectStructure } from "./helpers/axe";
import { READY, SCREENS } from "./helpers/routes";

// Every screen in light mode in both languages, and in dark mode in English:
// Spanish doesn't change the colors, so dark mode isn't checked twice (spec, Accessibility).
const PASSES = [
  { lang: "en", theme: "light", name: "in English" },
  { lang: "es", theme: "light", name: "in Spanish" },
  { lang: "en", theme: "dark", name: "in dark mode, in English" },
] as const;

for (const { lang, theme, name } of PASSES) {
  const tag = theme === "dark" ? `${lang}, dark` : lang;
  /** The pass's language and mode, after the first page has loaded. */
  const prepare = async (page: Page) => {
    if (lang === "es") await setLanguage(page, "es");
    if (theme === "dark") await setTheme(page, "dark");
  };

  test.describe(name, () => {
    for (const screen of SCREENS) {
      test(`${screen.path} has no axe violations`, async ({ page }) => {
        await page.goto(screen.path);
        await prepare(page);
        await expect(page.locator(READY)).toBeVisible();
        await expectStructure(page);
        await expectNoViolations(page, `${screen.path} (${tag})`);
      });
    }

    test("Page not found has no axe violations", async ({ page }) => {
      await page.goto("/nowhere");
      await prepare(page);
      await expectStructure(page);
      await expectNoViolations(page, `Page not found (${tag})`);
    });

    for (const path of ["/organizations/1", "/contacts/1", "/deals/1"]) {
      test(`the record page ${path} has no axe violations`, async ({ page }) => {
        await page.goto(path);
        await prepare(page);
        await expect(page.locator(READY)).toBeVisible();
        await expectStructure(page);
        await expectNoViolations(page, `${path} (${tag})`);
      });
    }

    test("the dashboard with every chart as a table has no axe violations", async ({ page }) => {
      await page.goto("/");
      await prepare(page);
      await expect(page.locator(READY)).toBeVisible();
      const buttons = page.getByRole("button", { name: lang === "en" ? "Table" : "Tabla", exact: true });
      await expect(buttons).toHaveCount(4);
      for (const button of await buttons.all()) await button.click();
      await expect(page.getByRole("table")).toHaveCount(4);
      await expectNoViolations(page, `the dashboard's tables (${tag})`);
    });

    test("the pipeline with a Move menu open has no axe violations", async ({ page }) => {
      await page.goto("/pipeline");
      await prepare(page);
      await expect(page.locator(READY)).toBeVisible();
      await page.getByRole("article").first().focus();
      await page.keyboard.press("m");
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("menu")).toHaveCount(2);
      await expectNoViolations(page, `the pipeline's Move menu (${tag})`);
    });

    test("a table's empty search has no axe violations", async ({ page }) => {
      await page.goto("/contacts?q=zzzz");
      await prepare(page);
      await expect(page.locator(READY)).toBeVisible();
      await expect(page.getByRole("button", { name: lang === "en" ? "Clear search" : "Borrar la búsqueda" }).last()).toBeVisible();
      await expectNoViolations(page, `an empty search (${tag})`);
    });

    test("a form with its errors, and a delete confirmation, have no axe violations", async ({ page }) => {
      await page.goto("/deals");
      await prepare(page);
      await expect(page.locator(READY)).toBeVisible();
      const words = lang === "en" ? { add: "New deal", save: "Save", cancel: "Cancel" } : { add: "Nuevo negocio", save: "Guardar", cancel: "Cancelar" };
      await page.getByRole("button", { name: words.add }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: words.save }).click();
      await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
      await expectNoViolations(page, `the deal form with errors (${tag})`);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();

      const firstRow = page.getByRole("table").getByRole("row").nth(1);
      await firstRow.getByRole("button", { name: lang === "en" ? /^Delete / : /^Eliminar / }).click();
      const ask = page.getByRole("alertdialog");
      await expect(ask.getByRole("button", { name: lang === "en" ? "Delete" : "Eliminar" })).toBeEnabled();
      await expectNoViolations(page, `the delete confirmation (${tag})`);
      await ask.getByRole("button", { name: words.cancel }).click();
    });

    test.describe("the sign-in screen", () => {
      // The browser logs the wrong password's 401 as an error; here it is the point.
      test.use({ allowedErrors: [/status of 401/] });

      test("the sign-in screen, empty and with its errors, has no axe violations", async ({ page }) => {
        await page.goto("/");
        await prepare(page);
        await showSignInScreen(page);
        // It has no side menu, so no nav: one h1, one main, and its own title.
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.getByRole("navigation")).toHaveCount(0);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(page).toHaveTitle(lang === "en" ? "Sign in · Accountable" : "Iniciar sesión · Accountable");
        await expectNoViolations(page, `the sign-in screen (${tag})`);

        const form = signInForm(page);
        await form.submit.click();
        await expect(page.locator('[aria-invalid="true"]')).toHaveCount(2);
        await expectNoViolations(page, `the sign-in screen with empty fields (${tag})`);

        await form.email.fill(SAM.email);
        await form.password.fill("not-the-password");
        await form.submit.click();
        await expect(page.getByRole("alert").filter({ hasText: /\p{L}/u })).toBeVisible();
        await expectNoViolations(page, `the sign-in screen with a wrong password (${tag})`);
      });
    });

    test("the side menu shrunk to icons has no axe violations", async ({ page }) => {
      await page.goto("/");
      await prepare(page);
      await page.getByRole("button", { name: lang === "en" ? "Shrink the menu" : "Contraer el menú" }).click();
      await expectNoViolations(page, `the shrunk menu (${tag})`);
    });
  });
}

test("with reduced motion, dialogs, messages and cards neither move nor fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  /** Every transition and animation on the element and inside it, that takes any time. */
  const moving = (selector: string) =>
    page.locator(selector).evaluateAll((elements) =>
      elements.flatMap((root) =>
        [root, ...root.querySelectorAll("*")].flatMap((el) => {
          const s = getComputedStyle(el);
          const takesTime = (list: string) => list.split(",").some((d) => parseFloat(d) > 0);
          const found: string[] = [];
          if (takesTime(s.transitionDuration)) found.push(`${el.tagName}.${el.className} transition ${s.transitionDuration}`);
          if (s.animationName !== "none" && takesTime(s.animationDuration))
            found.push(`${el.tagName}.${el.className} animation ${s.animationName} ${s.animationDuration}`);
          return found;
        }),
      ),
    );

  await page.goto("/pipeline");
  await expect(page.locator(READY)).toBeVisible();
  expect(await moving("article"), "the cards").toEqual([]);

  await page.getByRole("button", { name: "New deal", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await moving('[role="dialog"]'), "the dialog").toEqual([]);
  await page.keyboard.press("Escape");

  // Moving a card with its menu: it goes straight to its new place.
  await page.getByRole("button", { name: /^Move / }).first().click();
  await page.getByRole("menuitem", { name: "Move down" }).click();
  expect(await moving("article"), "the cards after a move").toEqual([]);

  // A message, from logging an activity.
  await page.goto("/contacts/1");
  await expect(page.locator(READY)).toBeVisible();
  await page.getByRole("textbox", { name: /^Description/ }).fill("Checked the motion.");
  await page.getByRole("button", { name: "Log activity", exact: true }).click();
  const message = page.getByRole("status").filter({ hasText: /\p{L}/u }).first();
  await expect(message).toBeVisible();
  expect(await moving('[role="region"] li'), "the messages").toEqual([]);
});
