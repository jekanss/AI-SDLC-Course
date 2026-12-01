import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { SAM, SESSION_KEY, signIn, signInForm } from "./helpers/auth";
import { READY, SCREENS } from "./helpers/routes";
import { E2E_API_PORT } from "./paths";

// Criterion 2: signed out, every screen shows the sign-in screen and every API
// route answers 401; signing in lands on the page asked for; the session
// outlives a refresh, and ends in every tab at once. Signing out from the user
// menu comes with the menu; the restart test checks that a restarted server
// asks to sign in again.

const SIGNED_OUT = { cookies: [], origins: [] };

/** Every address a person can open: each screen, a record page of each kind, and one that doesn't exist. */
const ADDRESSES = [...SCREENS.map((screen) => screen.path), "/organizations/1", "/contacts/1", "/deals/1", "/nowhere"];

/** The routes that answer without a session (spec, data-and-api.md). */
const OPEN_ROUTES = new Set(["/api/config", "/api/health", "/api/auth/local"]);

/** The sign-in screen is showing, alone, at the address that was asked for. */
async function expectSignInScreen(page: Page, address: string) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  await expect(page).toHaveTitle("Sign in · Accountable");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(page.locator(READY)).toHaveCount(0);
  const url = new URL(page.url());
  expect(url.pathname + url.search).toBe(address);
}

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("every screen shows the sign-in screen at its own address, and asks the API for nothing", async ({ page }) => {
    const refused: string[] = [];
    page.on("response", (response) => {
      if (response.status() === 401) refused.push(response.url());
    });
    for (const address of ADDRESSES) {
      await page.goto(address);
      await expectSignInScreen(page, address);
      await expect(signInForm(page).email).toBeVisible();
      await expect(signInForm(page).password).toBeVisible();
      await expect(page.getByText("No account? Ask the person who runs Accountable to add you.")).toBeVisible();
    }
    expect(refused, "requests the API refused while signed out").toEqual([]);
  });

  test("every API route answers 401 without a session, apart from config, health and local sign-in", async ({
    playwright,
    baseURL,
  }) => {
    // The schema comes straight from the API; the routes are then called through the web server, as the app does.
    const direct = await playwright.request.newContext({ baseURL: `http://127.0.0.1:${E2E_API_PORT}` });
    const anonymous = await playwright.request.newContext({ baseURL });
    try {
      const schema = (await (await direct.get("/openapi.json")).json()) as { paths: Record<string, Record<string, unknown>> };
      const answers: string[] = [];
      let checked = 0;
      for (const [route, methods] of Object.entries(schema.paths)) {
        if (OPEN_ROUTES.has(route)) continue;
        const url = route.replace(/\{[^}]+\}/g, "1");
        for (const method of Object.keys(methods).map((name) => name.toUpperCase())) {
          const response = await anonymous.fetch(url, { method, data: method === "GET" ? undefined : {} });
          checked += 1;
          if (response.status() !== 401) answers.push(`${method} ${url}: ${response.status()}`);
          else expect((await response.json()).error.code, `${method} ${url}`).toBe("unauthenticated");
        }
      }
      expect(checked, "routes checked").toBeGreaterThan(20);
      expect(answers, "routes that answered without a session").toEqual([]);

      // The open ones do answer.
      expect((await anonymous.get("/api/config")).ok()).toBe(true);
      expect((await anonymous.get("/api/health")).ok()).toBe(true);
      expect(await (await anonymous.get("/api/config")).json()).toMatchObject({ auth: "local" });
    } finally {
      await direct.dispose();
      await anonymous.dispose();
    }
  });

  test.describe("with the API's refusals in the console", () => {
    // The browser logs each 401 as an error; here they are the point.
    test.use({ allowedErrors: [/status of 401/] });

    test("a wrong password shows the message, empties the password and focuses it", async ({ page }) => {
      await page.goto("/");
      const form = signInForm(page);
      await form.email.fill(SAM.email);
      await form.password.fill("not-the-password");
      await form.submit.click();
      await expect(page.getByRole("alert")).toHaveText("The email or password is wrong.");
      await expect(form.password).toHaveValue("");
      await expect(form.password).toBeFocused();
      await expect(form.email).toHaveValue(SAM.email);
      await expectSignInScreen(page, "/");

      // The right one then signs in.
      await form.password.fill(SAM.password);
      await form.submit.click();
      await expect(page.locator(READY)).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
    });

    test("a session the API refuses ends with the message, at the same address", async ({ page }) => {
      await page.addInitScript(
        ([key]) => {
          if (sessionStorage.getItem("planted")) return;
          sessionStorage.setItem("planted", "1");
          const inAnHour = Math.floor(Date.now() / 1000) + 3600;
          localStorage.setItem(key, JSON.stringify({ accessToken: "not-a-token", refreshToken: null, expiresAt: inAnHour }));
        },
        [SESSION_KEY],
      );
      await page.goto("/deals?q=a");
      await expect(page.getByRole("status").filter({ hasText: "Your session ended. Sign in again." })).toBeVisible();
      await expectSignInScreen(page, "/deals?q=a");

      await signIn(page);
      await expect(page.locator(READY)).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deals");
      await expect(page.getByRole("searchbox")).toHaveValue("a");
    });
  });
});

test("signing in lands on the page asked for, with its search and filter, and a refresh stays signed in", async ({
  page,
  browser,
  baseURL,
}) => {
  // The address of a searched and filtered list, made the way a person makes it.
  await page.goto("/contacts");
  await expect(page.locator(READY)).toBeVisible();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("a");
  await expect(page).toHaveURL(/q=a/);
  await page.getByRole("radiogroup", { name: "Status" }).getByRole("radio", { name: /^Customer/ }).click();
  await expect(page).not.toHaveURL(/\/contacts\?q=a$/);
  const url = new URL(page.url());
  const address = url.pathname + url.search;

  // A browser that isn't signed in opens it.
  const context = await browser.newContext({ baseURL, storageState: SIGNED_OUT });
  try {
    const signedOut = await context.newPage();
    await signedOut.goto(address);
    await expectSignInScreen(signedOut, address);
    await signIn(signedOut);
    await expect(signedOut.locator(READY)).toBeVisible();
    await expect(signedOut.getByRole("heading", { level: 1 })).toHaveText("Contacts");
    expect(new URL(signedOut.url()).pathname + new URL(signedOut.url()).search).toBe(address);
    await expect(signedOut.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("a");
    await expect(
      signedOut.getByRole("radiogroup", { name: "Status" }).getByRole("radio", { name: /^Customer/ }),
    ).toHaveAttribute("aria-checked", "true");

    await signedOut.reload();
    await expect(signedOut.locator(READY)).toBeVisible();
    await expect(signedOut.getByRole("heading", { level: 1 })).toHaveText("Contacts");
  } finally {
    await context.close();
  }
});

test("ending the session in one tab shows the sign-in screen in the other", async ({ page, context }) => {
  await page.goto("/pipeline");
  await expect(page.locator(READY)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/deals");
  await expect(other.locator(READY)).toBeVisible();

  // What signing out does to the browser's copy of the session, until the user menu comes.
  await other.evaluate((key) => localStorage.removeItem(key), SESSION_KEY);
  await other.reload();
  await expectSignInScreen(other, "/deals");
  await expectSignInScreen(page, "/pipeline");
  await other.close();
});
