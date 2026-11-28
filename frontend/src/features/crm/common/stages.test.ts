// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { badgeTokens, OPEN_STAGES, STAGE_BADGE, STAGE_COLOR, STAGES, STATUS_BADGE, USUAL_PROBABILITY } from "./stages";

const css = readFileSync(join(__dirname, "../../../shared/styles/tokens.css"), "utf8");
const tokens = new Map(
  [...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toUpperCase()]),
);
const value = (name: string) => tokens.get(name);

describe("stages", () => {
  it("are in order, with their usual probabilities", () => {
    expect(STAGES).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
    expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(STAGES.map((stage) => USUAL_PROBABILITY[stage])).toEqual([10, 25, 50, 75, 100, 0]);
  });

  it("each have the spec's color (decision 3)", () => {
    expect(Object.fromEntries(STAGES.map((stage) => [stage, value(STAGE_COLOR[stage])]))).toEqual({
      new: "#118AB2",
      qualified: "#FFC145",
      proposal: "#F78C6B",
      negotiation: "#073B4C",
      won: "#06D6A0",
      lost: "#9AAEB4",
    });
  });

  it("each have the spec's badge", () => {
    const badges = Object.fromEntries(
      STAGES.map((stage) => {
        const { bg, text } = badgeTokens(STAGE_BADGE[stage]);
        return [stage, [value(bg), value(text)]];
      }),
    );
    expect(badges).toEqual({
      new: ["#D6ECF4", "#0B6E8F"],
      qualified: ["#FFF1D1", "#8A5A00"],
      proposal: ["#FDE3DA", "#A33F22"],
      negotiation: ["#073B4C", "#FFFFFF"],
      won: ["#D7F8EF", "#05785A"],
      lost: ["#E6EDEF", "#4A6670"],
    });
    // On the grey column, the Lost badge sits on white.
    const onColumn = badgeTokens("grey-on-column");
    expect([value(onColumn.bg), value(onColumn.text)]).toEqual(["#FFFFFF", "#4A6670"]);
  });
});

describe("contact statuses", () => {
  it("are Lead in Cerulean, Qualified in Marigold and Customer in Sea Green", () => {
    const badges = Object.fromEntries(
      Object.entries(STATUS_BADGE).map(([status, tone]) => {
        const { bg, text } = badgeTokens(tone);
        return [status, [value(bg), value(text)]];
      }),
    );
    expect(badges).toEqual({
      lead: ["#D6ECF4", "#0B6E8F"],
      qualified: ["#FFF1D1", "#8A5A00"],
      customer: ["#D7F8EF", "#05785A"],
    });
  });
});

describe("the spec's other colors", () => {
  it("are the tokens' values", () => {
    expect({
      page: value("--surface-page"),
      panel: value("--surface-panel"),
      ink: value("--text"),
      muted: value("--text-muted"),
      onDark: value("--text-on-dark"),
      line: value("--line"),
      primary: value("--button-primary-bg"),
      link: value("--text-link"),
      raspberry: value("--text-raspberry"),
      focus: value("--focus-ring"),
      revenueLine: value("--chart-revenue-line"),
      won: value("--chart-won"),
      lost: value("--chart-lost"),
      overdue: value("--date-block-overdue-bg"),
    }).toEqual({
      page: "#F0F4F5",
      panel: "#FFFFFF",
      ink: "#073B4C",
      muted: "#4A6670",
      onDark: "#CDD8DB",
      line: "#E6EDEF",
      primary: "#06D6A0",
      link: "#0B6E8F",
      raspberry: "#B81D4A",
      focus: "#0B6E8F",
      revenueLine: "#05785A",
      won: "#118AB2",
      lost: "#9AAEB4",
      overdue: "#FCDCE4",
    });
  });
});
