import type { Page, Request } from "@playwright/test";
import { expect, test } from "./fixtures";
import { READY, SCREENS } from "./helpers/routes";

// Criterion 10: every screen shows its data in under a second (decision 13).
const LIMIT_MS = 1000;

/** The API calls the page makes from now on, as `/api/path?query`. */
function recordApiCalls(page: Page) {
  const calls: string[] = [];
  const listener = (request: Request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) calls.push(`${url.pathname}${url.search}`);
  };
  page.on("request", listener);
  return { calls, stop: () => page.off("request", listener) };
}

/** Milliseconds from the start of the navigation to the screen's data, after a refresh. */
async function timeRefresh(page: Page, title: string): Promise<number> {
  await page.reload();
  await expect(page.locator(READY)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  // Set by markReadyTimes. performance.now() counts from the start of this document's navigation.
  const readyAt = await page.evaluate(() => (window as unknown as { __readyAt?: number }).__readyAt);
  expect(readyAt, "the time the ready mark appeared").toBeDefined();
  return readyAt!;
}

/** Watches for the ready mark from the very start of each document, so its time is exact. */
async function markReadyTimes(page: Page) {
  await page.addInitScript((selector) => {
    const watch = () =>
      new MutationObserver((_, observer) => {
        if (document.querySelector(selector)) {
          (window as unknown as { __readyAt?: number }).__readyAt = performance.now();
          observer.disconnect();
        }
      }).observe(document.documentElement, { attributes: true, subtree: true, childList: true });
    if (document.documentElement) watch();
    else document.addEventListener("DOMContentLoaded", watch);
  }, READY);
}

/** Milliseconds from a click on the side menu to the screen's data. */
async function timeLink(page: Page, linkName: RegExp, title: string): Promise<number> {
  await page.evaluate(() => {
    (window as unknown as { __clickAt: number }).__clickAt = performance.now();
    (window as unknown as { __readyAfter?: number }).__readyAfter = undefined;
  });
  // The frame takes the mark off while the next screen loads, and puts it back once it's ready.
  await page.evaluate((selector) => {
    const main = document.querySelector("main")!;
    new MutationObserver((_, observer) => {
      const h1 = document.querySelector("h1");
      if (document.querySelector(selector) && h1 && h1.textContent === (window as unknown as { __title: string }).__title) {
        (window as unknown as { __readyAfter?: number }).__readyAfter = performance.now();
        observer.disconnect();
      }
    }).observe(main, { attributes: true, subtree: true, childList: true, characterData: true });
  }, READY);
  await page.evaluate((text) => {
    (window as unknown as { __title: string }).__title = text;
  }, title);
  await page.getByRole("navigation").getByRole("link", { name: linkName }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.locator(READY)).toBeVisible();
  const readyAt = await page.waitForFunction(
    () => (window as unknown as { __readyAfter?: number }).__readyAfter,
  );
  const clickAt = await page.evaluate(() => (window as unknown as { __clickAt: number }).__clickAt);
  return ((await readyAt.jsonValue()) as number) - clickAt;
}

test("every screen shows its data in under a second, after a link and after a refresh", async ({ page }) => {
  await markReadyTimes(page);
  // Each screen once first, as the spec measures it: the app already running.
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    await expect(page.locator(READY)).toBeVisible();
  }

  const times: { what: string; ms: number }[] = [];
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    await expect(page.locator(READY)).toBeVisible();
    const refresh = await timeRefresh(page, screen.en);
    times.push({ what: `${screen.path} after a refresh`, ms: Math.round(refresh) });
  }

  // Following the side menu's links, round the five screens.
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  for (const screen of [...SCREENS.slice(1), SCREENS[0]]) {
    const link = new RegExp(`^${screen.en}`);
    const followed = await timeLink(page, link, screen.en);
    times.push({ what: `${screen.path} after following a link`, ms: Math.round(followed) });
  }
  // Every time is taken before any is checked, so a failure lists them all.
  const report = times.map((t) => `${t.what}: ${t.ms} ms`).join("; ");
  test.info().annotations.push({ type: "times", description: report });
  console.log(report);
  expect(times.filter((t) => t.ms >= LIMIT_MS), `screens at ${LIMIT_MS} ms or more`).toEqual([]);
});

test("the dashboard and the pipeline each take one API call, beside the side menu's counts", async ({ page }) => {
  for (const [path, call] of [
    ["/", "/api/dashboard"],
    ["/pipeline", "/api/pipeline"],
  ] as const) {
    const api = recordApiCalls(page);
    await page.goto(path);
    await expect(page.locator(READY)).toBeVisible();
    // Give any late call the chance to show.
    await page.waitForLoadState("networkidle");
    api.stop();
    expect(api.calls.sort(), `the calls on loading ${path}`).toEqual(["/api/counts", call].sort());
  }
});

test("a table asks for one page of 25 at a time", async ({ page }) => {
  for (const kind of ["organizations", "contacts", "deals"]) {
    const api = recordApiCalls(page);
    await page.goto(`/${kind}`);
    await expect(page.locator(READY)).toBeVisible();
    await page.waitForLoadState("networkidle");
    api.stop();
    const lists = api.calls.filter((call) => call.startsWith(`/api/${kind}?`) || call === `/api/${kind}`);
    expect(lists, `the list calls on ${kind}`).toHaveLength(1);
    await expect(page.locator("tbody tr")).toHaveCount(25);

    // The next page is one more call, for that page alone.
    const next = recordApiCalls(page);
    const pageTwo = page.waitForResponse((r) => r.url().includes(`/api/${kind}?`) && /[?&]page=2(&|$)/.test(r.url()));
    await page.getByRole("button", { name: "Next" }).click();
    await pageTwo;
    await expect(page.locator("tbody tr").first()).toBeVisible();
    next.stop();
    expect(next.calls.filter((call) => call.startsWith(`/api/${kind}?`))).toEqual([
      expect.stringMatching(/[?&]page=2(&|$)/),
    ]);
  }
});
