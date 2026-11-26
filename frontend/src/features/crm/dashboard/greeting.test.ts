import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { partOfDay } from "./greeting";

describe("the greeting", () => {
  it("is morning before noon, afternoon until 6 pm, then evening", () => {
    expect(partOfDay(0, 0)).toBe("morning");
    expect(partOfDay(11, 59)).toBe("morning");
    expect(partOfDay(12, 0)).toBe("afternoon");
    expect(partOfDay(17, 59)).toBe("afternoon");
    expect(partOfDay(18, 0)).toBe("evening");
    expect(partOfDay(23, 59)).toBe("evening");
  });

  it("is said in both languages", () => {
    const say = (hour: number, lng: string) => i18n.t(`dashboard:greeting.${partOfDay(hour)}`, { lng });
    expect([9, 13, 20].map((hour) => say(hour, "en"))).toEqual(["Good morning", "Good afternoon", "Good evening"]);
    expect([9, 13, 20].map((hour) => say(hour, "es"))).toEqual(["Buenos días", "Buenas tardes", "Buenas noches"]);
  });
});
