/** The time of day for the greeting: before noon, until 6 pm, then evening. */
export type PartOfDay = "morning" | "afternoon" | "evening";

export function partOfDay(hour: number, minute = 0): PartOfDay {
  const minutes = hour * 60 + minute;
  if (minutes < 12 * 60) return "morning";
  if (minutes < 18 * 60) return "afternoon";
  return "evening";
}
