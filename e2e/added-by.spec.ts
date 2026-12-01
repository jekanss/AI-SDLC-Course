import type { Page } from "@playwright/test";
import { expect, setLanguage, test } from "./fixtures";
import { apiGet } from "./helpers/api";
import { SAM } from "./helpers/auth";
import { READY } from "./helpers/routes";

// Criterion 3: each record and activity says who added it. The sample data was
// added by "Sample data"; what the test adds, signed in, by Sam Taylor.

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(READY)).toBeVisible();
}

/** A date the way the app writes it in English: "Nov 3, 2026". */
const DATE = String.raw`[A-Z][a-z]{2} \d{1,2}, \d{4}`;

/** Today on the browser's calendar, as the app writes it in English. */
const today = (page: Page) =>
  page.evaluate(() => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));

const timelineEntries = (page: Page, name: string) => page.getByRole("list", { name }).getByRole("listitem");

test("the sample data says it was added by Sample data, on each record page and its timeline", async ({ page }) => {
  for (const path of ["/organizations/1", "/contacts/1", "/deals/1"]) {
    await open(page, path);
    await expect(page.getByText(new RegExp(`^Added by Sample data on ${DATE}$`))).toBeVisible();
  }

  // A contact's timeline: each activity names who added it before its date.
  await open(page, "/contacts/1");
  const activity = timelineEntries(page, "Timeline").filter({ hasText: "Sample data ·" }).first();
  await expect(activity).toBeVisible();
  await expect(activity.getByText("Sample data", { exact: true })).toHaveAttribute("translate", "no");

  // In Spanish, the name stays as it is.
  await setLanguage(page, "es");
  await open(page, "/deals/1");
  await expect(page.getByText(/^Agregado por Sample data el .+\d{4}$/)).toBeVisible();
});

test("a record and an activity added in the test say Sam Taylor, on the record page, the timeline and the dashboard", async ({
  page,
  request,
}) => {
  // A record, added through its form.
  const name = "Zephyr Added By Test";
  await open(page, "/organizations");
  await page.getByRole("button", { name: "New organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("table").getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.locator(READY)).toBeVisible();
  await expect(page.getByText(`Added by ${SAM.name} on ${await today(page)}`, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(`Added by ${SAM.name} on ${await today(page)}`, { exact: true })).toBeVisible();

  // An activity, logged on a contact.
  const { items } = await apiGet(request, "/contacts?q=Ana%20Ruiz");
  await open(page, `/contacts/${items[0].id}`);
  const description = "Sent the signed order back.";
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("textbox", { name: "Description" }).fill(description);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Activity logged" }).first()).toBeVisible();
  const entry = timelineEntries(page, "Timeline").filter({ hasText: description });
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText(`${SAM.name} · Today`);
  await expect(entry.getByText(SAM.name, { exact: true })).toHaveAttribute("translate", "no");

  // The dashboard's recent activity, with the newest first.
  await open(page, "/");
  const recent = timelineEntries(page, "Recent activity").first();
  await expect(recent).toContainText(description);
  await expect(recent).toContainText(`${SAM.name} · Today`);
});
