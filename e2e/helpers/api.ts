import { expect, type APIRequestContext } from "@playwright/test";

/**
 * Reads from the API through the web server, as the app does. The fixtures'
 * `request` carries Sam Taylor's token, since every CRM route needs a session.
 */
export async function apiGet<T = any>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`/api${path}`);
  expect(response.ok(), `GET /api${path}`).toBeTruthy();
  return (await response.json()) as T;
}

export async function apiStatus(request: APIRequestContext, path: string): Promise<number> {
  return (await request.get(`/api${path}`)).status();
}

/** Numbers and money the way the app writes them in English. */
export const number = (value: number) => value.toLocaleString("en-US");
export const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** `YYYY-MM-DD` plus some days, as MM/DD/YYYY for typing into a date field. */
export function typedDate(iso: string, days = 0) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return { typed: `${mm}/${dd}/${date.getUTCFullYear()}`, iso: date.toISOString().slice(0, 10) };
}

/** A date the way the app shows it in English: "Dec 1, 2026". */
export function shownDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
