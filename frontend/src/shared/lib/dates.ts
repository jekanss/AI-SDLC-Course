/**
 * Dates as the API sends them: `YYYY-MM-DD`, always read as a local date.
 * `new Date("2026-11-01")` is read as UTC, which west of Greenwich shows as
 * 31 October, so nothing here ever passes a date's text to `new Date`.
 */
import type { Lang } from "@/shared/i18n";

export type IsoDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function build(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/** `2026-11-01` as 1 November, local time; nothing for a date that doesn't exist. */
export function parseIsoDate(text: string | null | undefined): Date | null {
  const match = text ? ISO.exec(text.trim()) : null;
  if (!match) return null;
  return build(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function toIsoDate(date: Date): IsoDate {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (!a || !b) return Number.NaN;
  // Noon to noon, so a daylight saving change can't shift the count.
  const noon = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  return Math.round((noon(b) - noon(a)) / 86_400_000);
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** The first day of the date's month. */
export function monthStart(iso: IsoDate): IsoDate {
  return `${iso.slice(0, 7)}-01`;
}

/**
 * A date typed in the current language: `11/26/2026` in English, `26/11/2026` in Spanish.
 * Dashes and dots work as well as slashes. Returns nothing for text that isn't a real date.
 */
export function parseTypedDate(text: string, lang: Lang): IsoDate | null {
  const trimmed = text.trim();
  if (ISO.test(trimmed)) {
    const date = parseIsoDate(trimmed);
    return date ? toIsoDate(date) : null;
  }
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (!match) return null;
  const [first, second, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const [month, day] = lang === "en" ? [first, second] : [second, first];
  const date = build(year, month, day);
  return date ? toIsoDate(date) : null;
}

/** A date as it's typed in the current language. */
export function formatTypedDate(iso: IsoDate | null | undefined, lang: Lang): string {
  const date = parseIsoDate(iso);
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const [day, month] = [pad(date.getDate()), pad(date.getMonth() + 1)];
  return lang === "en" ? `${month}/${day}/${date.getFullYear()}` : `${day}/${month}/${date.getFullYear()}`;
}
