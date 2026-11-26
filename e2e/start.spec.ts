import { expect, test } from "./fixtures";
import { READY, SCREENS } from "./helpers/routes";

test.describe("the frame", () => {
  for (const screen of SCREENS) {
    test(`is around ${screen.path}`, async ({ page }) => {
      await page.goto(screen.path);
      await expect(page.locator(READY)).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Main menu" });
      await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
      await expect(nav.getByRole("link", { name: /^Pipeline, \d+ open deals$/ })).toBeVisible();
      await expect(nav.getByRole("link", { name: /^Organizations, \d+ records$/ })).toBeVisible();
      await expect(page.getByRole("radiogroup", { name: "Language" })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(screen.en);
      await expect(page).toHaveTitle(`${screen.en} · Accountable`);
    });
  }

  test.describe("missing pages", () => {
    // The browser logs the API's 404 for a record that doesn't exist.
    test.use({ allowedErrors: [/status of 404/] });

    test("shows Page not found for an unknown address and a record that doesn't exist", async ({ page }) => {
      for (const path of ["/nowhere", "/deals/99999", "/contacts/abc", "/organizations/0"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
        await expect(page).toHaveTitle("Page not found · Accountable");
        await page.getByRole("link", { name: "Go to the dashboard" }).click();
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
      }
    });
  });
});
