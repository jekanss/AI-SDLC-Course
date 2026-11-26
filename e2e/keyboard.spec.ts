import type { APIRequestContext, Page } from "@playwright/test";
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
