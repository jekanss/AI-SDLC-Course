import path from "node:path";
import { expect, type APIRequest, type APIRequestContext, type Page } from "@playwright/test";
import { E2E_DIR } from "../paths";

/** The local test user, the only person local sign-in accepts (spec, account.md). */
export const SAM = { name: "Sam Taylor", email: "sam@example.com", password: "accountable-local" };

/** Where the global setup saves the signed-in browser's storage, for every test to start from. */
export const SESSION_FILE = path.join(E2E_DIR, "session.json");

/** Where the app keeps the session in local storage. */
export const SESSION_KEY = "accountable.session";

/**
 * The settings every server and seed the tests start get: local sign-in, and
 * Supabase's settings set empty, so nothing from the owner's shell or `.env`
 * can point them at Supabase (decision 20).
 */
export const LOCAL_SETTINGS = {
  ACCOUNTABLE_AUTH: "local",
  DATABASE_URL: "",
  SUPABASE_URL: "",
  SUPABASE_PUBLISHABLE_KEY: "",
} as const;

/** The sign-in screen's fields and button, in either language. */
export function signInForm(page: Page) {
  return {
    email: page.getByLabel(/^(Email|Correo)/),
    password: page.getByLabel(/^(Password|Contraseña)/),
    submit: page.getByRole("button", { name: /^(Sign in|Iniciar sesión)$/ }),
  };
}

/** Signs in through the sign-in screen, which must be showing, and waits for it to go. */
export async function signIn(page: Page, { email, password } = SAM) {
  const form = signInForm(page);
  await form.email.fill(email);
  await form.password.fill(password);
  await form.submit.click();
  await expect(form.password).toBeHidden();
}

/**
 * Drops the browser's copy of the session and reloads, as signing out leaves the
 * browser, so the sign-in screen shows in the language and mode chosen before.
 */
export async function showSignInScreen(page: Page) {
  await page.evaluate((key) => localStorage.removeItem(key), SESSION_KEY);
  await page.reload();
  await expect(signInForm(page).submit).toBeVisible();
}

/** The token of the session the page's browser holds. */
export async function sessionToken(page: Page): Promise<string> {
  const token = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as { accessToken?: string }).accessToken : undefined;
  }, SESSION_KEY);
  expect(token, "the browser's session token").toBeTruthy();
  return token!;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** A token for Sam Taylor, from local sign-in on the API behind `baseURL`. */
export async function localToken(request: APIRequestContext): Promise<string> {
  const response = await request.post("/api/auth/local", { data: { email: SAM.email, password: SAM.password } });
  expect(response.ok(), "POST /api/auth/local").toBeTruthy();
  return ((await response.json()) as { access_token: string }).access_token;
}

/** An API request context that sends Sam Taylor's token with every request, as the app does. */
export async function signedInRequest(playwrightRequest: APIRequest, baseURL: string): Promise<APIRequestContext> {
  const anonymous = await playwrightRequest.newContext({ baseURL });
  try {
    const token = await localToken(anonymous);
    return await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: bearer(token) });
  } finally {
    await anonymous.dispose();
  }
}
