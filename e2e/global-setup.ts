import fs from "node:fs";
import path from "node:path";
import { chromium, type FullConfig } from "@playwright/test";
import { SESSION_FILE, signIn } from "./helpers/auth";
import { READY } from "./helpers/routes";

/**
 * Signs in once as Sam Taylor, through the sign-in screen as a person would,
 * and saves the browser's storage, so every test starts signed in. Local tokens
 * last as long as the tests' API server, which runs for the whole test run.
 */
export default async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ baseURL });
    await page.goto("/");
    await signIn(page);
    await page.locator(READY).waitFor();
    await page.context().storageState({ path: SESSION_FILE });
  } finally {
    await browser.close();
  }
}
