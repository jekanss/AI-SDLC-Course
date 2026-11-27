import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { apiGet } from "./helpers/api";
import { READY } from "./helpers/routes";

type Board = { columns: { stage: string; cards: { id: number; name: string }[] }[] };

const names = async (request: APIRequestContext, stage: string) =>
  (await apiGet<Board>(request, "/pipeline")).columns.find((c) => c.stage === stage)!.cards.map((c) => c.name);

const card = (page: Page, name: string) =>
  page.getByRole("article").filter({ has: page.getByRole("link", { name, exact: true }) });
const announcer = (page: Page) => page.locator("[data-announcer]");
const shownNames = (page: Page, stage: string) =>
  page
    .locator(`section[data-stage="${stage}"]`)
    .getByRole("article")
    .evaluateAll((cards) => cards.map((c) => c.querySelector("h3")!.textContent!.trim()));

async function openPipeline(page: Page) {
  await page.goto("/pipeline");
  await page.locator(READY).waitFor();
}

test.describe("moving a card with the keyboard", () => {
  test("Space, ArrowDown, Space moves it one place down, says each step, and the order is kept", async ({ page, request }) => {
    const [first, second, ...rest] = await names(request, "proposal");
    await openPipeline(page);
    await card(page, first).focus();

    await page.keyboard.press("Space");
    await expect(announcer(page)).toHaveText(`Picked up ${first}. Column Proposal, position 1 of ${rest.length + 2}`);
    await page.keyboard.press("ArrowDown");
    await expect(announcer(page)).toHaveText(`${first} moved to column Proposal, position 2 of ${rest.length + 2}`);
    await page.keyboard.press("Space");
    await expect(announcer(page)).toHaveText(`Dropped ${first} in column Proposal, position 2 of ${rest.length + 2}`);
    await expect(card(page, first)).toBeFocused();

    await expect.poll(() => names(request, "proposal")).toEqual([second, first, ...rest]);
    await page.reload();
    await page.locator(READY).waitFor();
    expect(await shownNames(page, "proposal")).toEqual([second, first, ...rest]);
  });

  test("Enter works in place of Space, to pick it up and to drop it", async ({ page, request }) => {
    const [first, second, ...rest] = await names(request, "new");
    await openPipeline(page);
    await card(page, second).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(announcer(page)).toHaveText(`Dropped ${second} in column New, position 1 of ${rest.length + 2}`);
    await expect.poll(() => names(request, "new")).toEqual([second, first, ...rest]);
    // Enter on the card picks it up rather than following the link.
    await expect(page).toHaveURL(/\/pipeline$/);
  });

  test("Space, ArrowRight, Space moves it to the next column and changes its stage", async ({ page, request }) => {
    const [moving] = await names(request, "qualified");
    const proposal = await names(request, "proposal");
    await openPipeline(page);
    await card(page, moving).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await expect(announcer(page)).toHaveText(`${moving} moved to column Proposal, position 1 of ${proposal.length + 1}`);
    // The card keeps the focus in its new column.
    await expect(page.locator('section[data-stage="proposal"]').getByRole("article").first()).toBeFocused();
    await page.keyboard.press("Space");
    await expect.poll(async () => (await names(request, "proposal"))[0]).toBe(moving);
    const { items } = await apiGet(request, `/deals?q=${encodeURIComponent(moving)}`);
    const deal = items.find((item: any) => item.name === moving);
    expect(deal.stage).toBe("proposal");
    expect(deal.probability).toBe(50);
  });

  test("Escape puts it back where it was", async ({ page, request }) => {
    const before = await names(request, "proposal");
    const negotiation = await names(request, "negotiation");
    await openPipeline(page);
    await card(page, before[1]).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(announcer(page)).toHaveText(
      `Move cancelled. ${before[1]} is back in column Proposal, position 2 of ${before.length}`,
    );
    expect(await shownNames(page, "proposal")).toEqual(before);
    expect(await shownNames(page, "negotiation")).toEqual(negotiation);
    await expect(card(page, before[1])).toBeFocused();
    expect(await names(request, "proposal")).toEqual(before);
  });
});

test.describe("the Move menu with M", () => {
  test("Move to stage… → Won", async ({ page, request }) => {
    const [moving] = await names(request, "negotiation");
    await openPipeline(page);
    await card(page, moving).focus();
    await page.keyboard.press("m");
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Move to stage…" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    const stages = page.getByRole("menu").last();
    await expect(stages.getByRole("menuitem")).toHaveText(["New", "Qualified", "Proposal", "Won", "Lost"]);
    await expect(stages.getByRole("menuitem", { name: "New" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(stages.getByRole("menuitem", { name: "Won" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await names(request, "won"))[0]).toBe(moving);
    await expect(page.locator('section[data-stage="won"]').getByRole("article").first()).toBeFocused();
    await expect(page).toHaveURL(/\/pipeline$/);
  });

  test("Move up and Move down", async ({ page, request }) => {
    const [first, second, third, ...rest] = await names(request, "qualified");
    await openPipeline(page);
    await card(page, second).focus();
    await page.keyboard.press("m");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Move up" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => names(request, "qualified")).toEqual([second, first, third, ...rest]);
    await expect(card(page, second)).toBeFocused();

    await page.keyboard.press("m");
    // At the top, Move up is disabled and the arrows skip it.
    await expect(page.getByRole("menuitem", { name: "Move up" })).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Move down" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => names(request, "qualified")).toEqual([first, second, third, ...rest]);
  });
});

// ---------------------------------------------------------------- the whole app by keyboard

/** Presses Tab until the focus is on `target`, at most `limit` times. */
async function tabTo(page: Page, target: Locator, limit = 60) {
  await expect(target, "the element to Tab to").toHaveCount(1);
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached ${target}`);
}

const focused = (page: Page) => page.locator("*:focus");

/** True while the focus is inside the element. */
const holdsFocus = (locator: Locator) => locator.evaluate((el) => el.contains(document.activeElement));

test("Skip to content is the first Tab stop and moves the focus to main", async ({ page }) => {
  await page.goto("/");
  await page.locator(READY).waitFor();
  await page.keyboard.press("Tab");
  await expect(focused(page)).toHaveText("Skip to content");
  await expect(focused(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("a new contact with its organization picked in the picker, all by keyboard", async ({ page, request }) => {
  await page.goto("/contacts");
  await page.locator(READY).waitFor();
  await tabTo(page, page.getByRole("button", { name: "New contact", exact: true }).first());
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await tabTo(page, dialog.getByRole("textbox", { name: /^Name/ }), 5);
  await page.keyboard.type("Keyboard Kim");

  const picker = dialog.getByRole("combobox", { name: /^Organization/ });
  await tabTo(page, picker);
  const organizations = await apiGet<{ items: { name: string }[] }>(request, "/organizations?sort=name&dir=asc");
  const target = organizations.items[0].name;
  await page.keyboard.type(target);
  const option = page.getByRole("option", { name: new RegExp(`^${target}`) });
  await expect(option).toBeVisible();
  // Down until the organization is the highlighted option.
  for (let i = 0; i < 5 && (await option.getAttribute("aria-selected")) !== "true"; i++) {
    await page.keyboard.press("ArrowDown");
  }
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(picker).toHaveValue(target);

  await tabTo(page, dialog.getByRole("button", { name: "Save", exact: true }));
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  const saved = await apiGet<{ items: { name: string; organization: { name: string } | null }[] }>(
    request,
    "/contacts?q=Keyboard%20Kim",
  );
  expect(saved.items.map((c) => [c.name, c.organization?.name])).toEqual([["Keyboard Kim", target]]);
});

test("logging an activity with its follow-up picked in the calendar, all by keyboard", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.locator(READY).waitFor();
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Log activity", exact: true }) });
  await tabTo(page, form.getByRole("textbox", { name: /^Description/ }));
  await page.keyboard.type("Called to plan the next step.");

  const calendarButton = form.getByRole("button", { name: /^Choose a date for Follow-up date/ });
  await tabTo(page, calendarButton);
  await page.keyboard.press("Enter");
  const calendar = page.getByRole("grid");
  await expect(calendar).toBeVisible();
  // The focus lands on a day; one week on, then pick it.
  await expect(calendar.locator("button:focus")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(calendar).toBeHidden();
  await expect(form.getByRole("textbox", { name: /^Follow-up date/ })).not.toHaveValue("");

  await tabTo(page, form.getByRole("button", { name: "Log activity", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page.getByText("Called to plan the next step.")).toBeVisible();
});

test("deleting a record with its confirmation by keyboard, the focus kept in the dialog and given back", async ({
  page,
  request,
}) => {
  const before = (await apiGet<{ total: number }>(request, "/organizations")).total;
  await page.goto("/organizations/1");
  await page.locator(READY).waitFor();
  const deleteButton = page.getByRole("main").getByRole("button", { name: /^Delete/ }).first();
  await tabTo(page, deleteButton);
  await page.keyboard.press("Enter");
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();

  // Tab goes round inside the dialog and never leaves it.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await holdsFocus(confirm), `Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await holdsFocus(confirm), `Shift+Tab ${i + 1}`).toBe(true);
  }

  // Escape closes it and gives the focus back to the button that opened it.
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(deleteButton).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(confirm).toBeVisible();
  await tabTo(page, confirm.getByRole("button", { name: /^Delete/ }), 6);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/organizations$/);
  await expect.poll(async () => (await apiGet<{ total: number }>(request, "/organizations")).total).toBe(before - 1);
});

test("a form dialog keeps the focus inside, and gives it back when it closes", async ({ page }) => {
  await page.goto("/deals");
  await page.locator(READY).waitFor();
  const opener = page.getByRole("button", { name: "New deal", exact: true }).first();
  await tabTo(page, opener);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await holdsFocus(dialog), `Tab ${i + 1}`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

/** The focus ring: an outline of at least 2px, drawn when the focus comes by keyboard. */
async function expectFocusRing(page: Page, what: string) {
  const ring = await focused(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: s.outlineWidth, shadow: s.boxShadow };
  });
  const shown = (ring.style !== "none" && parseFloat(ring.width) >= 2) || ring.shadow !== "none";
  expect(shown, `the focus ring on ${what}: ${JSON.stringify(ring)}`).toBe(true);
}

test("the focus ring shows on buttons, links, inputs, cards, menu items and the side menu", async ({ page }) => {
  await page.goto("/organizations");
  await page.locator(READY).waitFor();
  const nav = page.getByRole("navigation");
  await tabTo(page, nav.getByRole("link").first());
  await expectFocusRing(page, "a side menu link");
  await tabTo(page, page.getByRole("radio", { name: "English" }));
  await expectFocusRing(page, "the language switcher");
  await tabTo(page, page.getByRole("button", { name: "Shrink the menu" }));
  await expectFocusRing(page, "the side menu's shrink button");
  const main = page.getByRole("main");
  await tabTo(page, main.getByRole("button", { name: "New organization", exact: true }).first());
  await expectFocusRing(page, "a button");
  await tabTo(page, main.getByRole("searchbox", { name: "Search organizations" }));
  await expectFocusRing(page, "an input");
  await tabTo(page, page.locator("tbody").getByRole("link").first());
  await expectFocusRing(page, "a link in a table");

  // Into the first card from the column's New deal button, rather than Tab across the whole page.
  await openPipeline(page);
  const column = page.locator("section[data-stage]").first();
  const firstCard = column.getByRole("article").first();
  await column.getByRole("button").first().focus();
  await tabTo(page, firstCard, 10);
  await expectFocusRing(page, "a card");
  await tabTo(page, firstCard.getByRole("link").first(), 5);
  await expectFocusRing(page, "a card's link");
  await tabTo(page, firstCard.getByRole("button", { name: /^Move / }), 5);
  await expectFocusRing(page, "a card's Move button");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(focused(page)).toHaveAttribute("role", "menuitem");
  await expectFocusRing(page, "a menu item");
});
