import type { Page } from "@playwright/test";
import { expect, setLanguage, test } from "./fixtures";
import { SAM, showSignInScreen, signInForm } from "./helpers/auth";
import { READY, SCREENS } from "./helpers/routes";
import { interfaceText, SAME_IN_BOTH } from "./helpers/untranslated";

test("the language choice survives a refresh, and switching back gives English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  await setLanguage(page, "es");
  await expect(page.getByRole("radiogroup", { name: "Idioma" })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "es-419");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Panel");
  for (const screen of SCREENS) {
    await page.getByRole("navigation").getByRole("link", { name: new RegExp(`^${screen.es}`) }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(screen.es);
  }

  await setLanguage(page, "en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deals");
});

test.describe("the sign-in screen", () => {
  // The browser logs the wrong password's 401 as an error; here it is the point.
  test.use({ allowedErrors: [/status of 401/] });

  test("follows the chosen language, with nothing left untranslated, its errors included", async ({ page }) => {
    const seen: Record<"en" | "es", Set<string>> = { en: new Set(), es: new Set() };
    for (const lang of ["en", "es"] as const) {
      await page.goto("/");
      await expect(page.locator(READY)).toBeVisible();
      await setLanguage(page, lang);
      await showSignInScreen(page);
      await expect(page.locator("html")).toHaveAttribute("lang", lang === "es" ? "es-419" : "en");
      const texts = await interfaceText(page);

      const form = signInForm(page);
      await form.submit.click();
      await expect(page.locator('[aria-invalid="true"]')).toHaveCount(2);
      for (const text of await interfaceText(page)) texts.add(text);

      await form.email.fill(SAM.email);
      await form.password.fill("not-the-password");
      await form.submit.click();
      await expect(page.getByRole("alert").filter({ hasText: /\p{L}/u })).toBeVisible();
      for (const text of await interfaceText(page)) texts.add(text);
      seen[lang] = texts;

      await form.password.fill(SAM.password);
      await form.submit.click();
      await expect(page.locator(READY)).toBeVisible();
    }

    expect(seen.es).toContain("Iniciar sesión");
    expect(seen.es).toContain("El correo o la contraseña no son correctos.");
    const untranslated = [...seen.en].filter((text) => seen.es.has(text) && !(text in SAME_IN_BOTH));
    expect(untranslated, "text that's the same in English and Spanish on the sign-in screen").toEqual([]);
  });
});

// ---------------------------------------------------------------- nothing left untranslated

type Lang = "en" | "es";

/** The words the scenes press, in each language. */
const WORDS = {
  en: {
    newOrganization: "New organization",
    newContact: "New contact",
    newDeal: "New deal",
    save: "Save",
    table: "Table",
    delete: /^Delete /,
    move: /^Move /,
    toStage: "Move to stage…",
    chooseDate: /^Choose a date for /,
    log: "Log activity",
    description: /^Description/,
    editEntry: /^Edit (note|call|email), /,
    shrink: "Shrink the menu",
    expand: "Expand the menu",
  },
  es: {
    newOrganization: "Nueva organización",
    newContact: "Nuevo contacto",
    newDeal: "Nuevo negocio",
    save: "Guardar",
    table: "Tabla",
    delete: /^Eliminar /,
    move: /^Mover /,
    toStage: "Mover a la etapa…",
    chooseDate: /^Elegir una fecha para /,
    log: "Registrar actividad",
    description: /^Descripción/,
    editEntry: /^Editar (nota|llamada|correo|email), /i,
    shrink: "Contraer el menú",
    expand: "Expandir el menú",
  },
} as const;

type Scene = { name: string; open: (page: Page, w: (typeof WORDS)[Lang]) => Promise<void> };

async function go(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(READY)).toBeVisible();
}

const SCENES: Scene[] = [
  ...[...SCREENS.map((s) => s.path), "/organizations/1", "/contacts/1", "/deals/1"].map((path) => ({
    name: `the screen ${path}`,
    open: (page: Page) => go(page, path),
  })),
  {
    name: "Page not found",
    open: async (page) => {
      await page.goto("/nowhere");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    },
  },
  {
    name: "the dashboard's charts as tables",
    open: async (page, w) => {
      await go(page, "/");
      for (const button of await page.getByRole("button", { name: w.table, exact: true }).all()) await button.click();
      await expect(page.locator("table").first()).toBeVisible();
    },
  },
  {
    name: "the pipeline's Move menu, with its stages",
    open: async (page, w) => {
      await go(page, "/pipeline");
      await page.getByRole("button", { name: w.move }).first().click();
      await page.getByRole("menuitem", { name: w.toStage }).click();
      await expect(page.getByRole("menu")).toHaveCount(2);
    },
  },
  ...(["newOrganization", "newContact", "newDeal"] as const).map((button, i) => ({
    name: `the ${button} form, with its errors`,
    open: async (page: Page, w: (typeof WORDS)[Lang]) => {
      await go(page, ["/organizations", "/contacts", "/deals"][i]);
      await page.getByRole("button", { name: w[button], exact: true }).first().click();
      await page.getByRole("dialog").getByRole("button", { name: w.save, exact: true }).click();
      await expect(page.getByRole("dialog").locator('[aria-invalid="true"]').first()).toBeVisible();
    },
  })),
  {
    name: "the calendar in the deal form",
    open: async (page, w) => {
      await go(page, "/deals");
      await page.getByRole("button", { name: w.newDeal, exact: true }).first().click();
      await page.getByRole("dialog").getByRole("button", { name: w.chooseDate }).first().click();
      await expect(page.getByRole("grid")).toBeVisible();
    },
  },
  {
    name: "Discard changes?",
    open: async (page, w) => {
      await go(page, "/organizations");
      await page.getByRole("button", { name: w.newOrganization, exact: true }).first().click();
      await page.getByRole("dialog").getByRole("textbox").first().fill("Something typed");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("alertdialog")).toBeVisible();
    },
  },
  {
    name: "a delete confirmation",
    open: async (page, w) => {
      await go(page, "/organizations");
      await page.getByRole("button", { name: w.delete }).first().click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expect(page.getByRole("alertdialog").getByRole("button").last()).toBeEnabled();
    },
  },
  ...["/organizations", "/contacts", "/deals"].map((path) => ({
    name: `the empty search on ${path}`,
    open: (page: Page) => go(page, `${path}?q=zzqqxx`),
  })),
  {
    name: "a message after logging an activity, and the edit dialog",
    open: async (page, w) => {
      await go(page, "/contacts/1");
      await page.getByRole("textbox", { name: w.description }).first().fill("Called to check in.");
      await page.getByRole("button", { name: w.log, exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: /\p{L}/u }).first()).toBeVisible();
      await page.getByRole("button", { name: w.editEntry }).first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  {
    name: "the side menu shrunk to icons",
    open: async (page, w) => {
      await go(page, "/");
      await page.getByRole("button", { name: w.shrink }).click();
      await expect(page.getByRole("button", { name: w.expand })).toBeVisible();
    },
  },
];

test("nothing is left untranslated on any screen, dialog, menu, calendar, empty state or message", async ({ page }) => {
  test.setTimeout(240_000);
  const seen: Record<Lang, Map<string, Set<string>>> = { en: new Map(), es: new Map() };
  for (const lang of ["en", "es"] as const) {
    await go(page, "/");
    await setLanguage(page, lang);
    for (const scene of SCENES) {
      await scene.open(page, WORDS[lang]);
      seen[lang].set(scene.name, await interfaceText(page));
      if (scene.name === "the side menu shrunk to icons") {
        await page.getByRole("button", { name: WORDS[lang].expand }).click();
      }
    }
  }

  const untranslated: string[] = [];
  for (const scene of SCENES) {
    const english = seen.en.get(scene.name)!;
    const spanish = seen.es.get(scene.name)!;
    expect(english.size, `interface text found on ${scene.name}`).toBeGreaterThan(0);
    for (const text of english) {
      if (spanish.has(text) && !(text in SAME_IN_BOTH)) untranslated.push(`${scene.name}: "${text}"`);
    }
  }
  expect([...new Set(untranslated)], "text that's the same in English and Spanish").toEqual([]);
});
