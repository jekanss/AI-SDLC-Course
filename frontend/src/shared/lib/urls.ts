/**
 * Web addresses. Only `http://` and `https://` are taken: a website is shown as
 * a link, and another scheme, such as `javascript:` or `file:`, would run or open
 * something when it's clicked. The API has the same rule.
 */
export function isWebAddress(text: string): boolean {
  if (/\s/.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname !== "";
  } catch {
    return false;
  }
}

/** `acme.com` becomes `https://acme.com`; an address with its scheme is left alone. */
export function withScheme(website: string): string {
  const trimmed = website.trim();
  if (!trimmed) return trimmed;
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^[^:/]+:\d+(\/|$)/.test(trimmed) ? trimmed : `https://${trimmed}`;
}
