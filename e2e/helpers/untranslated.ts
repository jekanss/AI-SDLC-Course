import type { Page } from "@playwright/test";

/**
 * The interface text on screen: every text node, plus the names given in
 * `aria-label`, `placeholder`, `title` and `alt`, visible or only for screen
 * readers. Record data is left out: it's marked `translate="no"` (plan, choice 8).
 * So is text made only of numbers, money and dates, which reads the same in
 * both languages without being untranslated.
 */
export async function interfaceText(page: Page): Promise<Set<string>> {
  const texts = await page.evaluate(() => {
    const found: string[] = [];
    const skip = (element: Element | null) =>
      !element || element.closest('[translate="no"], script, style, noscript, svg title') !== null;
    const shown = (element: Element) =>
      element.checkVisibility({ visibilityProperty: true } as CheckVisibilityOptions) ||
      // Visually hidden text is for screen readers, and is interface text too.
      element.closest(".visually-hidden") !== null;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (skip(parent) || !shown(parent!)) continue;
      found.push(node.textContent ?? "");
    }
    for (const element of document.body.querySelectorAll("[aria-label], [placeholder], [title], [alt]")) {
      if (skip(element)) continue;
      for (const name of ["aria-label", "placeholder", "title", "alt"]) {
        const value = element.getAttribute(name);
        if (value) found.push(value);
      }
    }
    return found;
  });

  const result = new Set<string>();
  for (const raw of texts) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!/\p{L}/u.test(text)) continue; // no letters: numbers, money, punctuation
    if (/^(USD|US\$|\$)?\s?[\d.,]+\s?(k|K|M)?$/.test(text)) continue; // money, shortened
    if (MONTHS.has(text.toLowerCase().replace(/\.$/, ""))) continue; // a date: "Nov" is "Nov" in both
    result.add(text);
  }
  return result;
}

/** Every month's name, short and long, in English and in Spanish, in lower case. */
const MONTHS = new Set(
  ["en-US", "es-419"].flatMap((locale) =>
    (["short", "long"] as const).flatMap((month) =>
      Array.from({ length: 12 }, (_, i) =>
        new Intl.DateTimeFormat(locale, { month, timeZone: "UTC" })
          .format(new Date(Date.UTC(2026, i, 15)))
          .toLowerCase()
          .replace(/\.$/, ""),
      ),
    ),
  ),
);

/**
 * Words that are the same in English and in Spanish, each with its reason. Any
 * other text found in both languages is untranslated.
 */
export const SAME_IN_BOTH: Record<string, string> = {
  Accountable: "the product's name",
  EN: "the code of the language, shown as it is in both",
  ES: "the code of the language, shown as it is in both",
  English: "each language is named in its own language",
  Español: "each language is named in its own language",
  Pipeline: "Spanish uses the English word, as the spec's Writing table does",
  USD: "the currency's code",
};
