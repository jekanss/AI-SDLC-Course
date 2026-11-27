import { expect, setLanguage, test } from "./fixtures";
import { expectNoViolations, expectStructure } from "./helpers/axe";
import { READY, SCREENS } from "./helpers/routes";

for (const lang of ["en", "es"] as const) {
  test.describe(`in ${lang === "en" ? "English" : "Spanish"}`, () => {
    for (const screen of SCREENS) {
      test(`${screen.path} has no axe violations`, async ({ page }) => {
        await page.goto(screen.path);
        if (lang === "es") await setLanguage(page, "es");
        await expect(page.locator(READY)).toBeVisible();
        await expectStructure(page);
        await expectNoViolations(page, `${screen.path} (${lang})`);
      });
    }

    test("Page not found has no axe violations", async ({ page }) => {
      await page.goto("/nowhere");
      if (lang === "es") await setLanguage(page, "es");
      await expectStructure(page);
      await expectNoViolations(page, `Page not found (${lang})`);
    });

    for (const path of ["/organizations/1", "/contacts/1", "/deals/1"]) {
      test(`the record page ${path} has no axe violations`, async ({ page }) => {
        await page.goto(path);
        if (lang === "es") await setLanguage(page, "es");
        await expect(page.locator(READY)).toBeVisible();
        await expectStructure(page);
        await expectNoViolations(page, `${path} (${lang})`);
      });
    }

    test("the dashboard with every chart as a table has no axe violations", async ({ page }) => {
      await page.goto("/");
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator(READY)).toBeVisible();
      const buttons = page.getByRole("button", { name: lang === "en" ? "Table" : "Tabla", exact: true });
      await expect(buttons).toHaveCount(4);
      for (const button of await buttons.all()) await button.click();
      await expect(page.getByRole("table")).toHaveCount(4);
      await expectNoViolations(page, `the dashboard's tables (${lang})`);
    });

    test("the pipeline with a Move menu open has no axe violations", async ({ page }) => {
      await page.goto("/pipeline");
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator(READY)).toBeVisible();
      await page.getByRole("article").first().focus();
      await page.keyboard.press("m");
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("menu")).toHaveCount(2);
      await expectNoViolations(page, `the pipeline's Move menu (${lang})`);
    });

    test("a table's empty search has no axe violations", async ({ page }) => {
      await page.goto("/contacts?q=zzzz");
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator(READY)).toBeVisible();
      await expect(page.getByRole("button", { name: lang === "en" ? "Clear search" : "Borrar la búsqueda" }).last()).toBeVisible();
      await expectNoViolations(page, `an empty search (${lang})`);
    });

    test("a form with its errors, and a delete confirmation, have no axe violations", async ({ page }) => {
      await page.goto("/deals");
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator(READY)).toBeVisible();
      const words = lang === "en" ? { add: "New deal", save: "Save", cancel: "Cancel" } : { add: "Nuevo negocio", save: "Guardar", cancel: "Cancelar" };
      await page.getByRole("button", { name: words.add }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: words.save }).click();
      await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
      await expectNoViolations(page, `the deal form with errors (${lang})`);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();

      const firstRow = page.getByRole("table").getByRole("row").nth(1);
      await firstRow.getByRole("button", { name: lang === "en" ? /^Delete / : /^Eliminar / }).click();
      const ask = page.getByRole("alertdialog");
      await expect(ask.getByRole("button", { name: lang === "en" ? "Delete" : "Eliminar" })).toBeEnabled();
      await expectNoViolations(page, `the delete confirmation (${lang})`);
      await ask.getByRole("button", { name: words.cancel }).click();
    });

    test("the side menu shrunk to icons has no axe violations", async ({ page }) => {
      await page.goto("/");
      if (lang === "es") await setLanguage(page, "es");
      await page.getByRole("button", { name: lang === "en" ? "Shrink the menu" : "Contraer el menú" }).click();
      await expectNoViolations(page, `the shrunk menu (${lang})`);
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
