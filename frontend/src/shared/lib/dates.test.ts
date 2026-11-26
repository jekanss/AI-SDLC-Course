import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatTypedDate, parseIsoDate, parseTypedDate, toIsoDate } from "./dates";

describe("reading the API's dates", () => {
  it("runs west of Greenwich, where reading a date as UTC would move it", () => {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBeGreaterThan(0);
  });

  it("reads 2026-11-01 as 1 November", () => {
    const date = parseIsoDate("2026-11-01")!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 10, 1]);
    expect(toIsoDate(date)).toBe("2026-11-01");
  });

  it("reads a date that doesn't exist as nothing", () => {
    expect(parseIsoDate("2026-02-30")).toBeNull();
    expect(parseIsoDate("2026-13-01")).toBeNull();
    expect(parseIsoDate("")).toBeNull();
    expect(parseIsoDate("soon")).toBeNull();
  });

  it("counts days across a daylight saving change", () => {
    expect(daysBetween("2026-11-01", "2026-11-02")).toBe(1);
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-11-26", "2026-11-19")).toBe(-7);
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
  });
});

describe("typed dates", () => {
  it("reads 11/26/2026 in English and 26/11/2026 in Spanish", () => {
    expect(parseTypedDate("11/26/2026", "en")).toBe("2026-11-26");
    expect(parseTypedDate("26/11/2026", "es")).toBe("2026-11-26");
    expect(parseTypedDate("1/5/2026", "en")).toBe("2026-01-05");
    expect(parseTypedDate("1/5/2026", "es")).toBe("2026-05-01");
  });

  it("reads a date that doesn't exist as nothing", () => {
    expect(parseTypedDate("26/11/2026", "en")).toBeNull();
    expect(parseTypedDate("02/30/2026", "en")).toBeNull();
    expect(parseTypedDate("31/04/2026", "es")).toBeNull();
    expect(parseTypedDate("tomorrow", "en")).toBeNull();
  });

  it("writes a date the way it's typed", () => {
    expect(formatTypedDate("2026-11-01", "en")).toBe("11/01/2026");
    expect(formatTypedDate("2026-11-01", "es")).toBe("01/11/2026");
    expect(formatTypedDate("", "en")).toBe("");
  });
});
