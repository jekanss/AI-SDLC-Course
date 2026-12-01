import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect, setLanguage, setTheme, test } from "./fixtures";
import { apiGet, money, number, typedDate } from "./helpers/api";
import { dragCard } from "./helpers/drag";
import { READY } from "./helpers/routes";

type Totals = { open_value: number; expected_revenue: number; open_deals: number };
type Card = { id: number; name: string; value: number; close_date: string };
type Board = { today: string; columns: { stage: string; cards: Card[] }[]; totals: Totals };
type Dashboard = {
  today: string;
  summary: { open_deals: number; open_value: number; overdue: number };
  this_month: { revenue: number; deals: number };
  year: { revenue: number; won: number; lost: number };
};

const board = (request: APIRequestContext) => apiGet<Board>(request, "/pipeline");
const dashboard = (request: APIRequestContext) => apiGet<Dashboard>(request, "/dashboard");

async function openDashboard(page: Page) {
  await page.goto("/");
  await page.locator(READY).waitFor();
}

const tile = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const digits = (text: string | null) => Number((text ?? "").replace(/[^\d]/g, ""));

/** A tile's full amount, which screen readers hear and the tooltip shows. */
const fullAmount = async (page: Page, name: string) =>
  digits(await tile(page, name).locator("[data-figure] .visually-hidden").textContent());

/** Turns a chart into its table and reads the rows' cells. */
async function tableOf(chart: Locator) {
  await chart.getByRole("button", { name: "Table" }).click();
  const rows = chart.getByRole("table").locator("tbody tr");
  return rows.evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll("th, td")].map((cell) => cell.textContent!.trim())));
}

/** "November 2026", the way the tables name a month. */
const monthYear = (iso: string, lang = "en-US") => {
  const [y, m] = iso.split("-").map(Number);
  const text = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "UTC" });
  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
};

test.describe("the figures", () => {
  test("the tiles match the pipeline's totals", async ({ page, request }) => {
    const { totals } = await board(request);
    await openDashboard(page);
    await expect(tile(page, "Open pipeline")).toContainText(money(totals.open_value));
    await expect(tile(page, "Open pipeline")).toContainText(`${number(totals.open_deals)} open deals`);
    await expect(tile(page, "Expected revenue")).toContainText(money(totals.expected_revenue));
    const share = Math.round((totals.expected_revenue / totals.open_value) * 100);
    await expect(tile(page, "Expected revenue")).toContainText(`${share}% of open value`);

    // The full amount shows in a tooltip, from the mouse and from the keyboard.
    await tile(page, "Open pipeline").locator("[data-figure]").hover();
    await expect(page.getByRole("tooltip")).toHaveText(money(totals.open_value));
  });

  test("the 12-month figures match the sums of the tables, and both month-by-month charts end with this month", async ({ page, request }) => {
    const data = await dashboard(request);
    await openDashboard(page);
    expect(await fullAmount(page, "Won in 12 months")).toBe(data.year.revenue);
    await expect(tile(page, "Won in 12 months")).toContainText(`${data.year.won} deals won · ${data.year.lost} lost`);

    const revenue = await tableOf(panel(page, "Revenue won, month by month"));
    expect(revenue).toHaveLength(12);
    expect(revenue.reduce((sum, [, amount]) => sum + digits(amount), 0)).toBe(data.year.revenue);
    expect(revenue[11][0]).toBe(`${monthYear(data.today)} (so far)`);

    const wonLost = await tableOf(panel(page, "Deals won, month by month"));
    expect(wonLost).toHaveLength(12);
    expect(wonLost.reduce((sum, [, won]) => sum + Number(won), 0)).toBe(data.year.won);
    expect(wonLost.reduce((sum, [, , lost]) => sum + Number(lost), 0)).toBe(data.year.lost);
    expect(wonLost[11][0]).toBe(monthYear(data.today));

    const thisMonth = Number(wonLost[11][1]);
    await expect(tile(page, "Won this month")).toContainText(`${thisMonth} deal${thisMonth === 1 ? "" : "s"}`);
    expect(await fullAmount(page, "Won this month")).toBe(digits(revenue[11][1]));
  });

  test("the funnel and the open pipeline have the same stages as their tables", async ({ page, request }) => {
    const { columns, totals } = await board(request);
    await openDashboard(page);
    const open = panel(page, "Open pipeline by stage");
    await expect(open).toContainText(`Open ${money(totals.open_value)} · expected ${money(totals.expected_revenue)}`);
    const rows = await tableOf(open);
    expect(rows.map(([stage]) => stage)).toEqual(["New", "Qualified", "Proposal", "Negotiation"]);
    for (const [i, stage] of ["new", "qualified", "proposal", "negotiation"].entries()) {
      const cards = columns.find((column) => column.stage === stage)!.cards;
      expect(rows[i][1]).toBe(String(cards.length));
      expect(digits(rows[i][2])).toBe(cards.reduce((sum, card) => sum + card.value, 0));
    }

    const funnel = await tableOf(panel(page, "Funnel"));
    expect(funnel.map(([stage]) => stage)).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won"]);
    // Each stage is reached by at least as much value as the next one.
    const values = funnel.map(([, value]) => digits(value));
    expect([...values].sort((a, b) => b - a)).toEqual(values);
  });
});

test("winning a deal raises Won this month by its value and lowers the open pipeline", async ({ page, request }) => {
  const before = await board(request);
  const moving = before.columns.find((c) => c.stage === "negotiation")!.cards[0];
  const wonTop = before.columns.find((c) => c.stage === "won")!.cards[0];
  await openDashboard(page);
  const wonBefore = await fullAmount(page, "Won this month");
  const note = await tile(page, "Won this month").getByText(/^\d+ deals? ·/).textContent();
  const dealsBefore = Number(note!.match(/^\d+/)![0]);

  await page.goto("/pipeline");
  await page.locator(READY).waitFor();
  await page.getByRole("button", { name: "Shrink the menu" }).click();
  const card = (name: string) => page.getByRole("article").filter({ has: page.getByRole("link", { name, exact: true }) });
  await dragCard(page, card(moving.name), card(wonTop.name), "top");
  // Won deals count in the month of their close date (decision 7).
  if (moving.close_date !== before.today) {
    await page.getByRole("button", { name: "Set close date to today" }).click();
    await expect.poll(async () => (await apiGet(request, `/deals/${moving.id}`)).close_date).toBe(before.today);
  } else {
    await expect.poll(async () => (await apiGet(request, `/deals/${moving.id}`)).stage).toBe("won");
  }

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.locator(READY).waitFor();
  await expect.poll(() => fullAmount(page, "Won this month")).toBe(wonBefore + moving.value);
  await expect(tile(page, "Won this month")).toContainText(`${dealsBefore + 1} deals ·`);
  expect(await fullAmount(page, "Open pipeline")).toBe(before.totals.open_value - moving.value);
  await expect(tile(page, "Open pipeline")).toContainText(`${before.totals.open_deals - 1} open deals`);
});

test("a follow-up for tomorrow shows under Coming up", async ({ page, request }) => {
  const { items } = await apiGet(request, "/contacts?q=Ana%20Ruiz");
  const today = (await dashboard(request)).today;
  await page.goto(`/contacts/${items[0].id}`);
  await page.locator(READY).waitFor();
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("radio", { name: "Call" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Send the signed order form.");
  await form.getByRole("textbox", { name: "Follow-up date" }).fill(typedDate(today, 1).typed);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Activity logged" }).first()).toBeVisible();

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.locator(READY).waitFor();
  const comingUp = page.getByRole("region", { name: /^Coming up · \d+$/ });
  const item = comingUp.getByRole("listitem").filter({ hasText: "Send the signed order form." });
  await expect(item).toContainText("Tomorrow");
  await expect(item).toContainText(`Call·${items[0].name}`);
});

test("the summary line matches the open deals and the overdue follow-ups", async ({ page, request }) => {
  const { totals } = await board(request);
  const { summary } = await dashboard(request);
  await openDashboard(page);
  const overdue = page.getByRole("region", { name: /^Overdue · \d+$/ });
  await expect(overdue.getByRole("listitem")).toHaveCount(summary.overdue);
  await expect(page.locator("main header p").last()).toHaveText(
    `You have ${number(totals.open_deals)} open deals worth ${money(totals.open_value)}, and ${summary.overdue} follow-ups are overdue.`,
  );
});

test.describe("the header", () => {
  test("shows today's date in each language, and New deal opens the deal form", async ({ page, request }) => {
    const { today } = await dashboard(request);
    const [y, m, d] = today.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    const long = (lang: string) => date.toLocaleDateString(lang, { dateStyle: "full", timeZone: "UTC" });
    await openDashboard(page);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.locator(`main header time[datetime="${today}"]`)).toHaveText(long("en-US"));
    await expect(page.getByText(/^Good (morning|afternoon|evening)$/)).toBeVisible();

    await page.getByRole("button", { name: "New deal" }).click();
    const dialog = page.getByRole("dialog", { name: "New deal" });
    await expect(dialog.getByRole("combobox", { name: /^Stage/ })).toHaveText("New");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await setLanguage(page, "es");
    await expect(page.getByRole("heading", { level: 1, name: "Panel" })).toBeVisible();
    await expect(page.locator(`main header time[datetime="${today}"]`)).toHaveText(long("es-419"));
    await expect(page.getByText(/^(Buenos días|Buenas tardes|Buenas noches)$/)).toBeVisible();
  });
});

test("clicking a stage in the open pipeline opens the pipeline at that column", async ({ page }) => {
  await openDashboard(page);
  await panel(page, "Open pipeline by stage").getByRole("link", { name: /^Negotiation \d+ deals? / }).click();
  await expect(page).toHaveURL(/\/pipeline\?stage=negotiation$/);
  await page.locator(READY).waitFor();
  await expect(page.getByRole("region", { name: "Negotiation", exact: true })).toBeInViewport({ ratio: 1 });
});

test("ticking Done on the dashboard removes the follow-up", async ({ page, request }) => {
  await openDashboard(page);
  const overdue = page.getByRole("region", { name: /^Overdue · \d+$/ });
  const first = overdue.getByRole("listitem").first();
  const id = await first.getAttribute("data-follow-up");
  const count = await overdue.getByRole("listitem").count();
  await first.getByRole("checkbox").click();
  await expect(page.locator(`[data-follow-up="${id}"]`)).toHaveCount(0);
  await expect(page.getByRole("region", { name: `Overdue · ${count - 1}` })).toBeVisible();
  await page.reload();
  await page.locator(READY).waitFor();
  await expect(page.locator(`[data-follow-up="${id}"]`)).toHaveCount(0);
  expect((await dashboard(request)).summary.overdue).toBe(count - 1);
});

test("the dashboard loads with two calls to the API", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) calls.push(url.pathname);
  });
  await openDashboard(page);
  await page.waitForLoadState("networkidle");
  expect(calls.sort()).toEqual(["/api/counts", "/api/dashboard"]);
});

test("each chart's tooltip can be reached with the keyboard", async ({ page }) => {
  await openDashboard(page);
  const charts = [
    { name: "Revenue won, month by month", says: /^[A-Z][a-z]+ \d{4}\$[\d,]+$/ },
    { name: "Funnel", says: /^(New|Qualified|Proposal|Negotiation|Won)\$[\d,]+\d+ deals?$/ },
    { name: "Deals won, month by month", says: /^[A-Z][a-z]+ \d{4}Won \d+ · Lost \d+$/ },
  ];
  for (const chart of charts) {
    const surface = panel(page, chart.name).locator(".recharts-surface");
    await surface.focus();
    await page.keyboard.press("ArrowRight");
    const tooltip = panel(page, chart.name).locator(".recharts-tooltip-wrapper");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText(chart.says);
  }
});

/**
 * Every fill and stroke drawn in the page's pictures that isn't a value of the current mode's
 * tokens. Recharts gives its shapes default colors of its own (#ccc, #fff), which colors.test.ts
 * can't see because they aren't in our source.
 */
function colorsOutsideTokens(page: Page) {
  return page.evaluate(() => {
    const names = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (!(rule instanceof CSSStyleRule) || !/^(:root|\[data-theme="dark"\])$/.test(rule.selectorText)) continue;
        for (const property of Array.from(rule.style)) if (property.startsWith("--")) names.add(property);
      }
    }
    const root = getComputedStyle(document.documentElement);
    const values = new Set([...names].map((name) => root.getPropertyValue(name).trim()));
    const colorless = /^(none|transparent|currentColor|url\(.*\))$/;
    const found = new Set<string>();
    for (const element of Array.from(document.querySelectorAll("main svg *"))) {
      for (const attribute of ["fill", "stroke", "stop-color"]) {
        const value = element.getAttribute(attribute);
        if (value === null || colorless.test(value) || values.has(value)) continue;
        // A fill on a shape with no area, such as the line of a tooltip's cursor, doesn't show.
        const box = element instanceof SVGGraphicsElement ? element.getBBox() : null;
        if (attribute === "fill" && box && (box.width === 0 || box.height === 0)) continue;
        const token = /^var\((--[a-z0-9-]+)\)$/.exec(value);
        if (!token || !names.has(token[1])) found.add(`<${element.tagName}> ${attribute}="${value}"`);
      }
    }
    return [...found];
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`in ${theme} mode, the charts and pictures draw only with the tokens, tooltips' cursors included`, async ({ page }) => {
    await openDashboard(page);
    await setTheme(page, theme);
    await expect(page.locator('[data-chart="revenue"] .recharts-area-curve')).toBeVisible();
    expect(await colorsOutsideTokens(page)).toEqual([]);
    // A tooltip draws a cursor and an active point of its own, so each chart is looked at with one open.
    for (const name of ["Revenue won, month by month", "Funnel", "Deals won, month by month"]) {
      await panel(page, name).locator(".recharts-surface").focus();
      await page.keyboard.press("ArrowRight");
      await expect(panel(page, name).locator(".recharts-tooltip-wrapper")).toBeVisible();
      expect(await colorsOutsideTokens(page), name).toEqual([]);
    }
  });
}

/**
 * Each word drawn in the charts that runs into another one or out of its panel, as
 * "revenue: "$12,000" runs into "Dec"". The charts place their words with SVG coordinates of
 * their own, so a label can land on the axis when the data puts it there.
 */
function wordsThatCollide(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    // A word's box is its whole line, taller than its letters, so two lines set close together,
    // such as "Dec" over "so far", share a pixel or two without their letters touching.
    const slack = 2;
    const inside = (a: DOMRect, b: DOMRect) =>
      a.left >= b.left - slack && a.right <= b.right + slack && a.top >= b.top - slack && a.bottom <= b.bottom + slack;
    const shared = (a: DOMRect, b: DOMRect) => ({
      across: Math.min(a.right, b.right) - Math.max(a.left, b.left),
      down: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
    });
    for (const chart of Array.from(document.querySelectorAll<HTMLElement>("[data-chart]"))) {
      const name = chart.dataset.chart;
      const box = chart.closest("section")!.getBoundingClientRect();
      const words = Array.from(chart.querySelectorAll("svg text"))
        .filter((text) => text.textContent!.trim() !== "")
        .map((text) => ({ text: text.textContent!.trim(), rect: text.getBoundingClientRect() }));
      words.forEach((word, i) => {
        if (!inside(word.rect, box)) found.push(`${name}: "${word.text}" leaves its panel`);
        for (const other of words.slice(i + 1)) {
          const { across, down } = shared(word.rect, other.rect);
          if (across > slack && down > slack) found.push(`${name}: "${word.text}" runs into "${other.text}" by ${down.toFixed(0)} px`);
        }
      });
    }
    return found;
  });
}

for (const [lang, width] of [
  ["en", 1440],
  ["es", 1280],
] as const) {
  test.describe(`in ${lang === "en" ? "English" : "Spanish"} at ${width} px, no word in the charts runs into another or out of its panel`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("with the sample data", async ({ page }) => {
      await openDashboard(page);
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator('[data-chart="revenue"] .recharts-area-curve')).toBeVisible();
      expect(await wordsThatCollide(page)).toEqual([]);
    });

    // Early in a month, little has been won yet, which puts the current month's point at the bottom of the chart.
    test("when this month has won little so far", async ({ page }) => {
      await page.route("**/api/dashboard", async (route) => {
        const response = await route.fetch();
        const data = (await response.json()) as { months: { revenue: number }[] };
        const top = Math.max(...data.months.map((month) => month.revenue));
        data.months[data.months.length - 1].revenue = Math.round(top / 50);
        await route.fulfill({ response, json: data });
      });
      await openDashboard(page);
      if (lang === "es") await setLanguage(page, "es");
      await expect(page.locator('[data-chart="revenue"] .recharts-area-curve')).toBeVisible();
      expect(await wordsThatCollide(page)).toEqual([]);
    });
  });
}

test("recent activity shows the 10 newest entries, each linking to its record",async ({ page, request }) => {
  const { recent } = await apiGet<{ recent: { kind: string; description?: string; deal: { name: string } | null }[] }>(
    request,
    "/dashboard",
  );
  await openDashboard(page);
  const list = page.getByRole("list", { name: "Recent activity" });
  const items = list.getByRole("listitem");
  await expect(items).toHaveCount(10);
  for (const [i, entry] of recent.entries()) {
    await expect(items.nth(i).getByRole("link")).toHaveCount(1);
    if (entry.kind === "activity") await expect(items.nth(i)).toContainText(entry.description!);
    else await expect(items.nth(i)).toContainText(`Moved from`);
  }
});
