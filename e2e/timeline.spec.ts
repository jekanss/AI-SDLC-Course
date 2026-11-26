import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { apiGet, shownDate, typedDate } from "./helpers/api";
import { READY } from "./helpers/routes";

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator(READY).waitFor();
}

const timeline = (page: Page) => page.getByRole("list", { name: "Timeline" });
const entries = (page: Page) => timeline(page).getByRole("listitem");

/** An open deal with a main contact, from the sample data. */
async function openDealWithContact(request: Parameters<typeof apiGet>[0]) {
  const { items } = await apiGet(request, "/deals?sort=stage");
  const deal = items.find((item: any) => item.contact && ["new", "qualified", "proposal", "negotiation"].includes(item.stage));
  return apiGet(request, `/deals/${deal.id}`);
}

async function logActivity(page: Page, type: "Note" | "Call" | "Email", description: string, followUp?: string) {
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("radio", { name: type }).click();
  await form.getByRole("textbox", { name: "Description" }).fill(description);
  if (followUp) await form.getByRole("textbox", { name: "Follow-up date" }).fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Activity logged" }).first()).toBeVisible();
  await expect(form.getByRole("textbox", { name: "Description" })).toHaveValue("");
}

test("a note logged on a contact appears at the top of its timeline", async ({ page, request }) => {
  const { items } = await apiGet(request, "/contacts?q=Ana%20Ruiz");
  await open(page, `/contacts/${items[0].id}`);
  await logActivity(page, "Note", "Asked for the new price list.");
  await expect(entries(page).first()).toContainText("Note");
  await expect(entries(page).first()).toContainText("Today");
  await expect(entries(page).first()).toContainText("Asked for the new price list.");
  await page.reload();
  await expect(entries(page).first()).toContainText("Asked for the new price list.");
});

test("a call on a deal with a follow-up shows on the deal and on its main contact's timeline", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  const { today } = await apiGet(request, `/deals/${deal.id}/timeline`);
  const tomorrow = typedDate(today, 1);

  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Call", "Went through the contract terms.", tomorrow.typed);
  const first = entries(page).first();
  await expect(first).toContainText("Call");
  await expect(first).toContainText("Went through the contract terms.");
  await expect(first).toContainText(`Follow up by ${shownDate(tomorrow.iso)}`);
  // On the deal's own timeline, the deal isn't named again.
  await expect(first.getByRole("link")).toHaveCount(0);

  await open(page, `/contacts/${deal.contact.id}`);
  const onContact = entries(page).filter({ hasText: "Went through the contract terms." });
  await expect(onContact).toHaveCount(1);
  await expect(onContact.getByRole("link", { name: deal.name, exact: true })).toHaveAttribute("href", `/deals/${deal.id}`);

  await open(page, "/");
  const comingUp = page.getByRole("region", { name: /^Coming up · \d+$/ });
  const onDashboard = comingUp.getByRole("listitem").filter({ hasText: "Went through the contract terms." });
  await expect(onDashboard).toContainText("Tomorrow");
  await expect(onDashboard).toContainText(`Call·${deal.name}·Deal`);
  await expect(onDashboard.getByRole("link", { name: deal.name, exact: true })).toHaveAttribute("href", `/deals/${deal.id}`);
});

test("a follow-up dated yesterday is on the dashboard under Overdue, 1 day overdue", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  const { today } = await apiGet(request, `/deals/${deal.id}/timeline`);
  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Note", "Chase the signed order form.", typedDate(today, -1).typed);
  await expect(entries(page).first()).toContainText("1 day overdue");

  await open(page, "/");
  const overdue = page.getByRole("region", { name: /^Overdue · \d+$/ });
  const item = overdue.getByRole("listitem").filter({ hasText: "Chase the signed order form." });
  await expect(item).toContainText("1 day overdue");
  await expect(item.locator("time")).toHaveAttribute("data-overdue", "true");
});

test("ticking Done on the dashboard removes the follow-up there and shows it done on the timeline", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  const { today } = await apiGet(request, `/deals/${deal.id}/timeline`);
  const tomorrow = typedDate(today, 1);
  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Call", "Confirm the delivery dates.", tomorrow.typed);

  await open(page, "/");
  // It stays in Recent activity, which is a record of what was logged.
  const followUps = page.getByRole("region", { name: "Follow-ups", exact: true });
  await followUps.getByRole("checkbox", { name: "Done: Confirm the delivery dates." }).click();
  await expect(followUps.getByText("Confirm the delivery dates.")).toHaveCount(0);
  await page.reload();
  await page.locator(READY).waitFor();
  await expect(followUps.getByText("Confirm the delivery dates.")).toHaveCount(0);

  await open(page, `/deals/${deal.id}`);
  const entry = entries(page).filter({ hasText: "Confirm the delivery dates." });
  await expect(entry.getByRole("checkbox", { name: `Done, follow-up by ${shownDate(tomorrow.iso)}` })).toBeChecked();
});

test("ticking Done shows the follow-up as done, after a refresh too", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  const { today } = await apiGet(request, `/deals/${deal.id}/timeline`);
  const tomorrow = typedDate(today, 1);
  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Email", "Sent the revised proposal.", tomorrow.typed);

  const done = entries(page).first().getByRole("checkbox", { name: `Done, follow-up by ${shownDate(tomorrow.iso)}` });
  await expect(done).not.toBeChecked();
  await done.click();
  await expect(done).toBeChecked();
  await page.reload();
  await expect(
    entries(page).first().getByRole("checkbox", { name: `Done, follow-up by ${shownDate(tomorrow.iso)}` }),
  ).toBeChecked();
});

test("an activity can be edited and deleted", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Note", "First draft of a note.");

  const first = entries(page).first();
  await first.getByRole("button", { name: "Edit note, Today" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await dialog.getByRole("textbox", { name: "Description" }).fill("Final note.");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Activity saved" }).first()).toBeVisible();
  await expect(entries(page).first()).toContainText("Final note.");
  await page.reload();
  await expect(entries(page).first()).toContainText("Final note.");

  await entries(page).first().getByRole("button", { name: "Delete note, Today" }).click();
  const ask = page.getByRole("alertdialog", { name: "Delete activity" });
  await expect(ask).toContainText("Delete this note?");
  await ask.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Activity deleted" }).first()).toBeVisible();
  await expect(timeline(page).getByText("Final note.")).toHaveCount(0);
  await page.reload();
  await page.locator(READY).waitFor();
  await expect(page.getByText("Final note.")).toHaveCount(0);
});

test("entries are newest first, stage changes included", async ({ page, request }) => {
  // A won deal has stage changes as well as activities.
  const { items } = await apiGet(request, "/deals?sort=stage&dir=desc");
  let dealId = 0;
  for (const item of items) {
    const { entries: list } = await apiGet(request, `/deals/${item.id}/timeline`);
    if (list.some((entry: any) => entry.kind === "stage_change") && list.some((entry: any) => entry.kind === "activity")) {
      dealId = item.id;
      break;
    }
  }
  expect(dealId).toBeGreaterThan(0);

  await open(page, `/deals/${dealId}`);
  await expect(timeline(page).getByText(/^Moved from/).first()).toBeVisible();
  const dates = await timeline(page).locator("time").evaluateAll((times) => times.map((t) => t.getAttribute("datetime")!));
  expect(dates.length).toBeGreaterThan(1);
  expect([...dates].sort().reverse()).toEqual(dates);
});

test("after a deal's main contact changes, its entries are on the new contact's timeline", async ({ page, request }) => {
  const deal = await openDealWithContact(request);
  const { items } = await apiGet(request, "/contacts?q=Alvaro%20Pena");
  const newContact = items[0];
  expect(newContact.id).not.toBe(deal.contact.id);

  await open(page, `/deals/${deal.id}`);
  await logActivity(page, "Call", "Call before the handover.");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  const picker = dialog.getByRole("combobox", { name: "Main contact" });
  await picker.click();
  await picker.fill("Álvaro");
  await page.getByRole("option", { name: /^Álvaro Peña/ }).click();
  await expect(picker).toHaveValue("Álvaro Peña");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deal saved" }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Álvaro Peña" })).toBeVisible();

  await open(page, `/contacts/${newContact.id}`);
  const moved = entries(page).filter({ hasText: "Call before the handover." });
  await expect(moved).toHaveCount(1);
  await expect(moved.getByRole("link", { name: deal.name, exact: true })).toBeVisible();

  await open(page, `/contacts/${deal.contact.id}`);
  await expect(entries(page).filter({ hasText: "Call before the handover." })).toHaveCount(0);
});
