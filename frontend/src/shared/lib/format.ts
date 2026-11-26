/**
 * Numbers, money, percentages and dates in `en-US` or `es-419` (decision 5).
 * Money is whole US dollars: `$12,500` and `USD 12,500`.
 */
import { useMemo } from "react";
import { i18n, LOCALES, useLanguage, type Lang } from "@/shared/i18n";
import { daysBetween, parseIsoDate, type IsoDate } from "./dates";

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat | Intl.RelativeTimeFormat>();

function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat | Intl.RelativeTimeFormat>(
  key: string,
  make: () => T,
): T {
  let value = cache.get(key) as T | undefined;
  if (!value) {
    value = make();
    cache.set(key, value);
  }
  return value;
}

function numberFormat(lang: Lang, options: Intl.NumberFormatOptions) {
  return cached(`n|${lang}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(LOCALES[lang], options));
}

function dateFormat(lang: Lang, options: Intl.DateTimeFormatOptions) {
  return cached(`d|${lang}|${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(LOCALES[lang], options));
}

function capitalize(text: string, lang: Lang) {
  return text.charAt(0).toLocaleUpperCase(LOCALES[lang]) + text.slice(1);
}

/** `$12,500` or `USD 12,500`. */
export function formatMoney(value: number, lang: Lang): string {
  return numberFormat(lang, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

/** `$1.3M` and `$835K`, or `USD 1.3 M` and `USD 835 k`, for the dashboard's tiles. */
export function formatMoneyShort(value: number, lang: Lang): string {
  const millions = Math.abs(value) >= 999_500;
  return numberFormat(lang, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    minimumFractionDigits: millions ? 1 : 0,
    maximumFractionDigits: millions ? 1 : 0,
  }).format(value);
}

export function formatNumber(value: number, lang: Lang): string {
  return numberFormat(lang, { maximumFractionDigits: 0 }).format(value);
}

/** A share from 0 to 1, as `67%`. */
export function formatShare(share: number, lang: Lang): string {
  return numberFormat(lang, { style: "percent", maximumFractionDigits: 0 }).format(share);
}

/** A whole percentage, such as a deal's probability: `75%`. */
export function formatPercent(value: number, lang: Lang): string {
  return formatShare(value / 100, lang);
}

/** `Nov 26, 2026` or `26 nov 2026`. */
export function formatDate(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? dateFormat(lang, { dateStyle: "medium" }).format(date) : "";
}

/** `Thursday, November 26, 2026` or `jueves, 26 de noviembre de 2026`. */
export function formatLongDate(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? dateFormat(lang, { dateStyle: "full" }).format(date) : "";
}

/** `Nov` or `nov`, for the follow-ups' date blocks. */
export function formatMonthShort(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? dateFormat(lang, { month: "short" }).format(date).replace(".", "") : "";
}

/** `Nov 26` or `26 nov`, for cards and axis labels. */
export function formatDayMonth(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? dateFormat(lang, { month: "short", day: "numeric" }).format(date) : "";
}

/** `October` or `octubre`. */
export function formatMonthName(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? dateFormat(lang, { month: "long" }).format(date) : "";
}

/** `November 2026` or `noviembre de 2026`. */
export function formatMonthYear(iso: IsoDate, lang: Lang): string {
  const date = parseIsoDate(iso);
  return date ? capitalize(dateFormat(lang, { month: "long", year: "numeric" }).format(date), lang) : "";
}

/** `Nov` or `Nov` for a chart's axis, capitalized in both languages. */
export function formatMonthAxis(iso: IsoDate, lang: Lang): string {
  return capitalize(formatMonthShort(iso, lang), lang);
}

function relative(days: number, lang: Lang): string {
  const numeric = Math.abs(days) <= 1 ? "auto" : "always";
  const format = cached(
    `r|${lang}|${numeric}`,
    () => new Intl.RelativeTimeFormat(LOCALES[lang], { numeric }),
  );
  return capitalize(format.format(days, "day"), lang);
}

/**
 * A timeline date: "Today", "Yesterday" and "2 days ago" for the last 7 days,
 * and the full date before that.
 */
export function formatRelativeDay(iso: IsoDate, today: IsoDate, lang: Lang): string {
  const days = daysBetween(today, iso);
  if (Number.isNaN(days)) return "";
  if (days <= 0 && days >= -7) return relative(days, lang);
  return formatDate(iso, lang);
}

/**
 * How far off a follow-up is: "7 days overdue", "Today", "Tomorrow", or the
 * day of the week for the rest of the coming week.
 */
export function formatFollowUpDistance(iso: IsoDate, today: IsoDate, lang: Lang): string {
  const days = daysBetween(today, iso);
  if (Number.isNaN(days)) return "";
  if (days < 0) return i18n.t("common:followUp.overdue", { count: -days, lng: lang });
  if (days <= 1) return relative(days, lang);
  if (days <= 7) {
    const date = parseIsoDate(iso)!;
    return capitalize(dateFormat(lang, { weekday: "long" }).format(date), lang);
  }
  return formatDate(iso, lang);
}

/** The helpers above, bound to the current language. */
export function useFormat() {
  const lang = useLanguage();
  return useMemo(
    () => ({
      lang,
      money: (value: number) => formatMoney(value, lang),
      moneyShort: (value: number) => formatMoneyShort(value, lang),
      number: (value: number) => formatNumber(value, lang),
      share: (share: number) => formatShare(share, lang),
      percent: (value: number) => formatPercent(value, lang),
      date: (iso: IsoDate) => formatDate(iso, lang),
      longDate: (iso: IsoDate) => formatLongDate(iso, lang),
      dayMonth: (iso: IsoDate) => formatDayMonth(iso, lang),
      monthShort: (iso: IsoDate) => formatMonthShort(iso, lang),
      monthName: (iso: IsoDate) => formatMonthName(iso, lang),
      monthAxis: (iso: IsoDate) => formatMonthAxis(iso, lang),
      monthYear: (iso: IsoDate) => formatMonthYear(iso, lang),
      relativeDay: (iso: IsoDate, today: IsoDate) => formatRelativeDay(iso, today, lang),
      followUpDistance: (iso: IsoDate, today: IsoDate) => formatFollowUpDistance(iso, today, lang),
    }),
    [lang],
  );
}
