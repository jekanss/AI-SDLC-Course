import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { apiGet, money, typedDate } from "./helpers/api";
import { dragCard } from "./helpers/drag";
import { READY } from "./helpers/routes";

/**
 * The message area. Radix also reads each message out through a short-lived
 * copy with role="status" outside it, still there for a moment after a fast
 * render, so a message is looked for inside the area.
 */
const shownMessages = (page: Page) => page.getByRole("region", { name: /^Messages/ });

type Card = { id: number; name: string; value: number; probability: number; close_date: string; late: boolean; contact: { id: number; name: string } | null };
type Column = { stage: string; count: number; total_value: number; expected_revenue: number; cards: Card[] };
type Board = { today: string; columns: Column[]; totals: { open_value: number; expected_revenue: number; open_deals: number } };

const STAGE_NAMES: Record<string, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};
const OPEN = ["new", "qualified", "proposal", "negotiation"];

async function openPipeline(page: Page) {
  await page.goto("/pipeline");
  await page.locator(READY).waitFor();
}

const board = (request: APIRequestContext) => apiGet<Board>(request, "/pipeline");
const columnOf = (data: Board, stage: string) => data.columns.find((c) => c.stage === stage)!;

const column = (page: Page, stage: string) => page.getByRole("region", { name: STAGE_NAMES[stage], exact: true });
const cardsIn = (page: Page, stage: string) => column(page, stage).getByRole("article");
const card = (page: Page, name: string) =>
  page.getByRole("article").filter({ has: page.getByRole("link", { name, exact: true }) });

/** The deals' names in a column, top first. */
const namesIn = (page: Page, stage: string) =>
  cardsIn(page, stage).evaluateAll((cards) => cards.map((c) => c.querySelector("h3")!.textContent!.trim()));

const digits = (text: string | null) => Number((text ?? "").replace(/[^\d]/g, ""));

/** A column's total value, as shown. */
const shownTotal = async (page: Page, stage: string) =>
  digits(await column(page, stage).locator("p").first().textContent());

/** The board's figures in the header, as shown. */
async function shownFigures(page: Page) {
  const figures = page.locator("header dl dd");
  return {
    openValue: digits(await figures.nth(0).textContent()),
    expected: digits(await figures.nth(1).textContent()),
    openDeals: digits(await figures.nth(2).textContent()),
  };
}

/** The sum of value × probability, rounded once with halves going up, as the app does. */
const expectedOf = (cards: Pick<Card, "value" | "probability">[]) =>
  Math.floor((cards.reduce((sum, c) => sum + c.value * c.probability, 0) + 50) / 100);

async function shrinkMenu(page: Page) {
  await page.getByRole("button", { name: "Shrink the menu" }).click();
}

test.describe("dragging a card", () => {
  test("to another column, it lands where it was dropped and the totals change before the save returns", async ({ page, request }) => {
    const before = await board(request);
    const proposal = columnOf(before, "proposal");
    const negotiation = columnOf(before, "negotiation");
    const moving = proposal.cards[0];
    const target = negotiation.cards[1];

    // The save is held back until the test lets it through.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/deals/*/move", async (route) => {
      await held;
      await route.continue();
    });

    await openPipeline(page);
    await dragCard(page, card(page, moving.name), card(page, target.name), "top");

    // Dropped above the second card, so it's second.
    await expect.poll(() => namesIn(page, "negotiation")).toEqual([negotiation.cards[0].name, moving.name, ...negotiation.cards.slice(1).map((c) => c.name)]);
    expect((await namesIn(page, "proposal"))[0]).toBe(proposal.cards[1].name);

    // The figures have changed while the save is still waiting.
    expect(await shownTotal(page, "proposal")).toBe(proposal.total_value - moving.value);
    expect(await shownTotal(page, "negotiation")).toBe(negotiation.total_value + moving.value);
    const open = before.columns.filter((c) => OPEN.includes(c.stage)).flatMap((c) => c.cards);
    const expected = expectedOf(open.map((c) => (c.id === moving.id ? { ...c, probability: 75 } : c)));
    const figures = await shownFigures(page);
    expect(figures).toEqual({ openValue: before.totals.open_value, expected, openDeals: before.totals.open_deals });
    await expect(column(page, "negotiation")).toContainText(`Expected ${money(expectedOf([...negotiation.cards, { ...moving, probability: 75 }]))}`);

    const saved = page.waitForResponse((response) => response.url().includes("/move"));
    release();
    expect((await saved).ok()).toBeTruthy();
    expect((await board(request)).columns[3].cards[1].id).toBe(moving.id);

    // The Deals table shows the new stage and its probability.
    await page.goto(`/deals?q=${encodeURIComponent(moving.name)}`);
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: moving.name, exact: true }) });
    await expect(row).toContainText("Negotiation");
    await expect(row).toContainText("75%");

    // And its timeline says it moved.
    await page.goto(`/deals/${moving.id}`);
    await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first()).toContainText(
      "Moved from Proposal to Negotiation",
    );
  });

  test("within a column, higher and lower, keeps its place after a refresh", async ({ page, request }) => {
    const names = columnOf(await board(request), "proposal").cards.map((c) => c.name);
    await openPipeline(page);

    // The third card goes to the top.
    await dragCard(page, card(page, names[2]), card(page, names[0]), "top");
    const higher = [names[2], names[0], names[1], ...names.slice(3)];
    await expect.poll(() => namesIn(page, "proposal")).toEqual(higher);

    // The card now second goes down to third. (Lower down, the column would
    // start scrolling under the pointer, as it should.)
    await dragCard(page, card(page, names[0]), card(page, names[1]), "middle");
    const lower = [names[2], names[1], names[0], ...names.slice(3)];
    await expect.poll(() => namesIn(page, "proposal")).toEqual(lower);

    await expect.poll(async () => columnOf(await board(request), "proposal").cards.map((c) => c.name)).toEqual(lower);
    await page.reload();
    await page.locator(READY).waitFor();
    expect(await namesIn(page, "proposal")).toEqual(lower);
  });

  test("replaces a probability set by hand with the new stage's probability", async ({ page, request }) => {
    const moving = columnOf(await board(request), "proposal").cards[0];
    const target = columnOf(await board(request), "negotiation").cards[0];
    expect((await request.patch(`/api/deals/${moving.id}`, { data: { probability: 65 } })).ok()).toBeTruthy();

    await openPipeline(page);
    await dragCard(page, card(page, moving.name), card(page, target.name), "top");
    await expect.poll(async () => (await apiGet(request, `/deals/${moving.id}`)).probability).toBe(75);
    await page.goto(`/deals/${moving.id}`);
    await expect(page.getByRole("main")).toContainText("Probability in %75%");
  });

  test("to Won makes the contact a customer, and Set close date to today sets the date", async ({ page, request }) => {
    const before = await board(request);
    const candidates = columnOf(before, "negotiation").cards.filter((c) => c.contact && c.close_date !== before.today);
    let moving: Card | null = null;
    for (const candidate of candidates) {
      const contact = await apiGet(request, `/contacts/${candidate.contact!.id}`);
      if (contact.status !== "customer") {
        moving = candidate;
        break;
      }
    }
    expect(moving, "a negotiation whose contact isn't a customer yet").not.toBeNull();
    const won = columnOf(before, "won");

    await openPipeline(page);
    await shrinkMenu(page);
    await dragCard(page, card(page, moving!.name), card(page, won.cards[0].name), "top");

    const message = shownMessages(page).getByRole("status").filter({ hasText: `${moving!.contact!.name} is now a customer` });
    await expect(message).toBeVisible();
    await expect.poll(async () => (await namesIn(page, "won"))[0]).toBe(moving!.name);
    expect(await shownFigures(page)).toMatchObject({ openDeals: before.totals.open_deals - 1, openValue: before.totals.open_value - moving!.value });

    await message.getByRole("button", { name: "Set close date to today" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Close date set to today" }).first()).toBeVisible();
    await expect.poll(async () => (await apiGet(request, `/deals/${moving!.id}`)).close_date).toBe(before.today);

    await page.goto(`/contacts?q=${encodeURIComponent(moving!.contact!.name)}`);
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: moving!.contact!.name, exact: true }) });
    await expect(row).toContainText("Customer");
  });

  test("to Lost with a close date in the past offers Set close date to today", async ({ page, request }) => {
    const before = await board(request);
    const late = before.columns.filter((c) => OPEN.includes(c.stage)).flatMap((c) => c.cards).find((c) => c.late)!;
    await openPipeline(page);
    await shrinkMenu(page);
    await dragCard(page, card(page, late.name), card(page, columnOf(before, "lost").cards[0].name), "top");

    const message = shownMessages(page).getByRole("status").filter({ hasText: "The close date isn't today." });
    await expect(message).toBeVisible();
    await message.getByRole("button", { name: "Set close date to today" }).click();
    await expect.poll(async () => (await apiGet(request, `/deals/${late.id}`)).close_date).toBe(before.today);
    expect((await apiGet(request, `/deals/${late.id}`)).stage).toBe("lost");
  });

  test.describe("when the save fails", () => {
    test.use({ allowedErrors: [/status of 500/] });

    test("puts the card back, with a message", async ({ page, request }) => {
      const before = await board(request);
      const moving = columnOf(before, "proposal").cards[0];
      await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, json: { error: { code: "server_error", fields: {} } } }));
      await openPipeline(page);
      await dragCard(page, card(page, moving.name), card(page, columnOf(before, "negotiation").cards[0].name), "top");

      await expect(shownMessages(page).getByRole("status").filter({ hasText: `${moving.name} wasn't moved.` })).toBeVisible();
      await expect.poll(async () => (await namesIn(page, "proposal"))[0]).toBe(moving.name);
      expect(await shownTotal(page, "proposal")).toBe(columnOf(before, "proposal").total_value);
      expect((await apiGet(request, `/deals/${moving.id}`)).stage).toBe("proposal");
    });
  });
});

test("a column's + adds a deal at that stage, at the top", async ({ page, request }) => {
  await openPipeline(page);
  await page.getByRole("button", { name: "New deal in Qualified" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await expect(dialog.getByRole("combobox", { name: "Stage" })).toHaveText("Qualified");
  await expect(dialog.getByRole("textbox", { name: "Probability in %" })).toHaveValue("25");
  await dialog.getByRole("textbox", { name: "Name" }).fill("Column Deal");
  await dialog.getByRole("textbox", { name: "Value in USD" }).fill("8000");
  await dialog.getByRole("textbox", { name: "Close date" }).fill(typedDate((await board(request)).today, 30).typed);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await namesIn(page, "qualified"))[0]).toBe("Column Deal");
});

test("changing the stage in the deal form fills in its probability, adds a timeline entry and puts the card at the top", async ({ page, request }) => {
  const moving = columnOf(await board(request), "qualified").cards[2];
  await page.goto(`/deals/${moving.id}`);
  await page.locator(READY).waitFor();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("combobox", { name: "Stage" }).click();
  await page.getByRole("option", { name: "Proposal" }).click();
  await expect(dialog.getByRole("textbox", { name: "Probability in %" })).toHaveValue("50");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first()).toContainText(
    "Moved from Qualified to Proposal",
  );

  await openPipeline(page);
  expect((await namesIn(page, "proposal"))[0]).toBe(moving.name);
});

test("late cards say Late", async ({ page, request }) => {
  const late = (await board(request)).columns.flatMap((c) => c.cards).filter((c) => c.late);
  expect(late.length).toBeGreaterThan(0);
  await openPipeline(page);
  for (const deal of late.slice(0, 3)) {
    await expect(card(page, deal.name)).toContainText("Late");
  }
  const onTime = (await board(request)).columns[0].cards.find((c) => !c.late)!;
  await expect(card(page, onTime.name)).not.toContainText("Late");
});

test("Won and Lost are left out of the totals", async ({ page, request }) => {
  const data = await board(request);
  await openPipeline(page);
  const open = await Promise.all(OPEN.map((stage) => shownTotal(page, stage)));
  const figures = await shownFigures(page);
  expect(figures.openValue).toBe(open.reduce((a, b) => a + b, 0));
  expect(figures.openDeals).toBe(OPEN.reduce((sum, stage) => sum + columnOf(data, stage).count, 0));
  expect(figures.expected).toBe(expectedOf(data.columns.filter((c) => OPEN.includes(c.stage)).flatMap((c) => c.cards)));
  for (const stage of ["won", "lost"]) {
    await expect(column(page, stage)).toContainText("Not in the open totals");
    expect(await shownTotal(page, stage)).toBe(columnOf(data, stage).total_value);
  }
});

test("clicking a card opens its deal", async ({ page, request }) => {
  const deal = columnOf(await board(request), "new").cards[0];
  await openPipeline(page);
  await card(page, deal.name).locator("span.num").first().click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(deal.name);
});

test.describe("the board's width", () => {
  const wrap = (page: Page) => page.locator("section[data-stage]").first().locator("xpath=../..");
  const widths = (page: Page) =>
    page.locator("section[data-stage]").evaluateAll((columns) => columns.map((c) => c.getBoundingClientRect().width));

  test("at 1280 px the board scrolls sideways, with no column narrower than 200 px", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openPipeline(page);
    const sizes = await wrap(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeGreaterThan(sizes.client);
    for (const width of await widths(page)) expect(width).toBeGreaterThanOrEqual(200);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  });

  test("at 1440 px with the side menu shrunk, all six columns fit", async ({ page }) => {
    await openPipeline(page);
    await shrinkMenu(page);
    await expect.poll(() => wrap(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const width of await widths(page)) expect(width).toBeGreaterThanOrEqual(200);
  });

  test("the Won column's cards scroll on their own, while the rest of the board stays still", async ({ page }) => {
    await openPipeline(page);
    await shrinkMenu(page);
    const lists = page.locator("section[data-stage] ul");
    const wonList = column(page, "won").getByRole("list");
    expect(await wonList.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await wonList.hover();
    await page.mouse.wheel(0, 600);
    await expect.poll(() => wonList.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    const others = await lists.evaluateAll((all) =>
      all.filter((el) => el.closest("section")!.getAttribute("data-stage") !== "won").map((el) => el.scrollTop),
    );
    expect(others.every((top) => top === 0)).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
