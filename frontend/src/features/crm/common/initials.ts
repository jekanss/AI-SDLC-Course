/**
 * A contact's initials: the first letters of the first and last words of the
 * name, or one letter for a single word.
 */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = Array.from(words[0])[0] ?? "";
  if (words.length === 1) return first.toLocaleUpperCase();
  const last = Array.from(words[words.length - 1])[0] ?? "";
  return (first + last).toLocaleUpperCase();
}
