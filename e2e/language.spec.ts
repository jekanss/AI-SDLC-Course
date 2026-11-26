import { expect, setLanguage, test } from "./fixtures";
import { READY, SCREENS } from "./helpers/routes";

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
