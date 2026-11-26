import { expect, test } from "./fixtures";

test("the app opens on the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Dashboard/ })).toBeVisible();
});
