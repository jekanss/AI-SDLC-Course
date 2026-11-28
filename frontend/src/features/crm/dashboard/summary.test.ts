import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { summaryParts, type SummaryFigures } from "./summary";

/** The line as plain text, without the tags `<Trans>` turns into styles. */
function line(figures: SummaryFigures, lng: "en" | "es", value = lng === "en" ? "$2,033,500" : "USD 2,033,500") {
  return summaryParts(figures)
    .map((part) => i18n.t(`dashboard:${part.key}`, { lng, count: part.count, value }))
    .join("")
    .replace(/<\/?\w+>/g, "");
}

describe("the summary line", () => {
  it("says how many follow-ups are overdue", () => {
    expect(line({ open_deals: 44, overdue: 4 }, "en")).toBe(
      "You have 44 open deals worth $2,033,500, and 4 follow-ups are overdue.",
    );
    expect(line({ open_deals: 44, overdue: 4 }, "es")).toBe(
      "Tienes 44 negocios abiertos por USD 2,033,500 y 4 seguimientos atrasados.",
    );
    expect(line({ open_deals: 1, overdue: 1 }, "en")).toBe(
      "You have 1 open deal worth $2,033,500, and 1 follow-up is overdue.",
    );
  });

  it("ends with nothing overdue", () => {
    expect(line({ open_deals: 44, overdue: 0 }, "en")).toBe(
      "You have 44 open deals worth $2,033,500, and nothing is overdue.",
    );
    expect(line({ open_deals: 44, overdue: 0 }, "es")).toBe(
      "Tienes 44 negocios abiertos por USD 2,033,500 y nada atrasado.",
    );
  });

  it("starts with no open deals", () => {
    expect(line({ open_deals: 0, overdue: 2 }, "en")).toBe("You have no open deals, and 2 follow-ups are overdue.");
    expect(line({ open_deals: 0, overdue: 0 }, "en")).toBe("You have no open deals, and nothing is overdue.");
    expect(line({ open_deals: 0, overdue: 0 }, "es")).toBe("No tienes negocios abiertos y nada atrasado.");
  });

  it("marks the overdue part, for dark Raspberry", () => {
    const [, late] = summaryParts({ open_deals: 3, overdue: 2 });
    expect(i18n.t(`dashboard:${late.key}`, { lng: "en", count: late.count })).toBe(
      ", and <over>2 follow-ups are overdue</over>.",
    );
  });
});
