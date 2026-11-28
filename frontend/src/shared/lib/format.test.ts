import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatFollowUpDistance,
  formatLongDate,
  formatMoney,
  formatMoneyShort,
  formatPercent,
  formatRelativeDay,
  formatShare,
} from "./format";

/** Intl can put a non-breaking space in `USD 12,500`; compare with plain spaces. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

const TODAY = "2026-11-26"; // a Thursday

describe("money", () => {
  it("is whole US dollars, with the currency in both languages", () => {
    expect(plain(formatMoney(12_500, "en"))).toBe("$12,500");
    expect(plain(formatMoney(12_500, "es"))).toBe("USD 12,500");
    expect(plain(formatMoney(0, "en"))).toBe("$0");
    expect(plain(formatMoney(0, "es"))).toBe("USD 0");
    expect(plain(formatMoney(2_033_500.4, "en"))).toBe("$2,033,500");
  });

  it("is shortened on the tiles", () => {
    expect(plain(formatMoneyShort(1_286_200, "en"))).toBe("$1.3M");
    expect(plain(formatMoneyShort(1_286_200, "es"))).toBe("USD 1.3 M");
    expect(plain(formatMoneyShort(2_033_500, "en"))).toBe("$2.0M");
    expect(plain(formatMoneyShort(835_325, "en"))).toBe("$835K");
    expect(plain(formatMoneyShort(118_400, "es"))).toBe("USD 118 k");
    expect(plain(formatMoneyShort(0, "en"))).toBe("$0");
    expect(plain(formatMoneyShort(0, "es"))).toBe("USD 0");
  });
});

describe("percentages", () => {
  it("formats shares and whole percentages", () => {
    expect(plain(formatShare(0.6667, "en"))).toBe("67%");
    expect(plain(formatShare(0.41, "es"))).toBe("41%");
    expect(plain(formatPercent(75, "en"))).toBe("75%");
    expect(plain(formatPercent(0, "es"))).toBe("0%");
  });
});

describe("dates", () => {
  it("formats in each language", () => {
    expect(plain(formatDate("2026-11-26", "en"))).toBe("Nov 26, 2026");
    expect(plain(formatDate("2026-11-26", "es"))).toBe("26 nov 2026");
    expect(plain(formatLongDate("2026-11-26", "en"))).toBe("Thursday, November 26, 2026");
    expect(plain(formatLongDate("2026-11-26", "es"))).toBe("jueves, 26 de noviembre de 2026");
  });

  it("never shifts the first of the month west of Greenwich", () => {
    expect(formatDate("2026-11-01", "en")).toBe("Nov 1, 2026");
  });
});

describe("relative days", () => {
  it("says Today, Yesterday and 2 days ago", () => {
    expect(formatRelativeDay(TODAY, TODAY, "en")).toBe("Today");
    expect(formatRelativeDay("2026-11-25", TODAY, "en")).toBe("Yesterday");
    expect(formatRelativeDay("2026-11-24", TODAY, "en")).toBe("2 days ago");
    expect(formatRelativeDay("2026-11-19", TODAY, "en")).toBe("7 days ago");
  });

  it("says Hoy, Ayer and Hace 2 días", () => {
    expect(formatRelativeDay(TODAY, TODAY, "es")).toBe("Hoy");
    expect(formatRelativeDay("2026-11-25", TODAY, "es")).toBe("Ayer");
    expect(formatRelativeDay("2026-11-24", TODAY, "es")).toBe("Hace 2 días");
  });

  it("gives the full date beyond 7 days", () => {
    expect(formatRelativeDay("2026-11-18", TODAY, "en")).toBe("Nov 18, 2026");
    expect(plain(formatRelativeDay("2026-11-18", TODAY, "es"))).toBe("18 nov 2026");
  });
});

describe("follow-up distances", () => {
  it("counts the days overdue", () => {
    expect(formatFollowUpDistance("2026-11-19", TODAY, "en")).toBe("7 days overdue");
    expect(formatFollowUpDistance("2026-11-25", TODAY, "en")).toBe("1 day overdue");
    expect(formatFollowUpDistance("2026-11-19", TODAY, "es")).toBe("Vencido hace 7 días");
    expect(formatFollowUpDistance("2026-11-25", TODAY, "es")).toBe("Vencido hace 1 día");
  });

  it("says Today, Tomorrow, then the day of the week", () => {
    expect(formatFollowUpDistance(TODAY, TODAY, "en")).toBe("Today");
    expect(formatFollowUpDistance("2026-11-27", TODAY, "en")).toBe("Tomorrow");
    expect(formatFollowUpDistance("2026-11-30", TODAY, "en")).toBe("Monday");
    expect(formatFollowUpDistance("2026-12-02", TODAY, "en")).toBe("Wednesday");
    expect(formatFollowUpDistance(TODAY, TODAY, "es")).toBe("Hoy");
    expect(formatFollowUpDistance("2026-11-27", TODAY, "es")).toBe("Mañana");
    expect(formatFollowUpDistance("2026-11-30", TODAY, "es")).toBe("Lunes");
  });
});
