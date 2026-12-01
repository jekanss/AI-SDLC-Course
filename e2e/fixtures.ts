import { spawnSync } from "node:child_process";
import { test as base, expect, type Page } from "@playwright/test";
import { LOCAL_SETTINGS, signedInRequest } from "./helpers/auth";
import { E2E_DB_PATH, ROOT } from "./paths";

/**
 * Replaces all the data with the sample data, while the app keeps running. The
 * seed keeps the `users` table, so the session the tests start with still works.
 */
export function reseed() {
  const result = spawnSync("uv", ["run", "--no-sync", "python", "-m", "backend.seed", "--local"], {
    cwd: ROOT,
    env: { ...process.env, ...LOCAL_SETTINGS, ACCOUNTABLE_DB_PATH: E2E_DB_PATH },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`The seed failed:\n${result.stdout}\n${result.stderr}`);
  }
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

type Fixtures = {
  /** Console errors a test causes on purpose, such as a forced 500. */
  allowedErrors: RegExp[];
  _checks: void;
};

/**
 * Every test starts signed in as Sam Taylor: the page from the storage the global
 * setup saved, and `request`, which reads the API as the app does, with a token.
 * Any request outside localhost fails the test, which also shows that no test
 * reached Supabase.
 */
export const test = base.extend<Fixtures>({
  allowedErrors: [[], { option: true }],
  request: async ({ playwright, baseURL }, use) => {
    const request = await signedInRequest(playwright.request, baseURL!);
    await use(request);
    await request.dispose();
  },
  _checks: [
    async ({ page, context, allowedErrors }, use) => {
      reseed();

      const errors: string[] = [];
      const outside: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message}`));
      await context.route(
        (url) => !["http:", "https:", "ws:", "wss:"].includes(url.protocol) ? false : !LOCAL_HOSTS.has(url.hostname),
        async (route) => {
          outside.push(route.request().url());
          await route.abort();
        },
      );

      await use();

      expect(outside, "requests outside localhost").toEqual([]);
      const unexpected = errors.filter((text) => !allowedErrors.some((re) => re.test(text)));
      expect(unexpected, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Switches the language through the switcher in the side menu. */
export async function setLanguage(page: Page, lang: "en" | "es") {
  const name = lang === "es" ? "Español" : "English";
  await page.getByRole("radio", { name }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", lang === "es" ? "es-419" : "en");
}

/** Switches to light or dark mode through the switch in the side menu, if it isn't on already. */
export async function setTheme(page: Page, theme: "light" | "dark") {
  const html = page.locator("html");
  const isDark = (await html.getAttribute("data-theme")) === "dark";
  if (isDark !== (theme === "dark")) {
    await page.getByRole("button", { name: /^(Dark mode|Modo oscuro)$/ }).click();
  }
  if (theme === "dark") await expect(html).toHaveAttribute("data-theme", "dark");
  else await expect(html).not.toHaveAttribute("data-theme");
}
