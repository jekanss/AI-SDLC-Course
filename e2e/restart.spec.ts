import fs from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext } from "@playwright/test";
import { expect, test } from "./fixtures";
import { APP_URL, listening, APP_API_PORT, APP_WEB_PORT, startApp, stopApp, type RunningApp } from "./helpers/app";
import { bearer, sessionToken, signIn, signInForm } from "./helpers/auth";
import { READY } from "./helpers/routes";
import { E2E_DIR } from "./paths";

// Criteria 1, 2 and 8: the one command starts the app from nothing, and every
// change and the language choice survive a restart of the app and the browser.
// Local sign-in's tokens don't outlive the server, so after a restart the app
// asks to sign in again, saying the session ended.

const RESTART_DIR = path.join(E2E_DIR, "restart");
const DB_PATH = path.join(RESTART_DIR, "data", "accountable.db");
const PROFILE_DIR = path.join(RESTART_DIR, "browser-profile");
// Vite's cache and build of its own, apart from the owner's and the other tests'.
const VITE_DIR = path.join(E2E_DIR, "restart-vite");

// Starting the app twice, the first time with a database to create, takes a while.
test.describe.configure({ timeout: 360_000 });

let app: RunningApp | null = null;

test.beforeAll(() => {
  fs.rmSync(RESTART_DIR, { recursive: true, force: true });
});

test.afterEach(async () => {
  if (app) await stopApp(app);
  app = null;
});

async function openBrowser(): Promise<BrowserContext> {
  // A profile kept on disk, so local storage outlives the browser, as on the owner's computer.
  return chromium.launchPersistentContext(PROFILE_DIR, {
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    baseURL: APP_URL,
  });
}

test("from an empty folder, the one command creates and seeds the database, and lands on the dashboard", async () => {
  expect(fs.existsSync(path.dirname(DB_PATH)), "the data folder before the first start").toBe(false);
  app = await startApp(DB_PATH, VITE_DIR);
  expect(fs.existsSync(DB_PATH), "the database after the first start").toBe(true);

  const browser = await openBrowser();
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
    await signIn(page);
    await expect(page.locator(READY)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
    const token = await sessionToken(page);
    const counts = await (await page.request.get("/api/counts", { headers: bearer(token) })).json();
    expect(counts).toMatchObject({ organizations: 30 });
    expect(counts.deals).toBeGreaterThan(80);
    await expect(page.getByRole("navigation").getByRole("link", { name: /^Pipeline, \d+ open deals$/ })).toBeVisible();
  } finally {
    await browser.close();
  }

  // Stopping the app stops everything it started.
  await stopApp(app);
  app = null;
  expect(await listening(APP_API_PORT)).toBe(false);
  expect(await listening(APP_WEB_PORT)).toBe(false);
});

test("an edit and the Spanish choice survive stopping the app and closing the browser", async () => {
  app ??= await startApp(DB_PATH, VITE_DIR);
  const newName = "Renewal kept after a restart";

  let browser = await openBrowser();
  let dealId: number;
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    await page.goto("/deals");
    // Signed out, or holding a session from before the first test's restart.
    await expect(signInForm(page).submit).toBeVisible();
    await signIn(page);
    await expect(page.locator(READY)).toBeVisible();
    await page.getByRole("radio", { name: "Español" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es-419");

    // Edit a deal through its form, in Spanish.
    const token = await sessionToken(page);
    const deals = await (await page.request.get("/api/deals", { headers: bearer(token) })).json();
    dealId = deals.items[0].id;
    await page.goto(`/deals/${dealId}`);
    await expect(page.locator(READY)).toBeVisible();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: /^Nombre/ }).fill(newName);
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(newName);
  } finally {
    await browser.close();
  }

  await stopApp(app);
  app = await startApp(DB_PATH, VITE_DIR);

  browser = await openBrowser();
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    await page.goto(`/deals/${dealId!}`);
    // The restarted server doesn't know the old token: the app asks to sign in again, in Spanish.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Iniciar sesión");
    await expect(page.getByRole("status").filter({ hasText: "Tu sesión terminó. Vuelve a iniciar sesión." })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/deals/${dealId!}$`));
    await signIn(page);
    await expect(page.locator(READY)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "es-419");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(newName);
    await expect(page.getByRole("navigation").getByRole("link", { name: /^Negocios/ })).toBeVisible();
  } finally {
    await browser.close();
  }
});
