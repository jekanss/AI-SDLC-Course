// @vitest-environment node
import { describe, expect, it } from "vitest";
import { tokenValues } from "@/shared/test/tokenSheet";
import { badgeTokens, OPEN_STAGES, STAGE_BADGE, STAGE_COLOR, STAGES, STATUS_BADGE, USUAL_PROBABILITY } from "./stages";

const light = tokenValues("light");
const dark = tokenValues("dark");
const value = (name: string) => light.get(name)?.toUpperCase();
const darkValue = (name: string) => dark.get(name)?.toUpperCase();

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

describe("stages in dark mode", () => {
  it("each have the spec's chart color, with Negotiation in Sea Mist (decision 16)", () => {
    expect(Object.fromEntries(STAGES.map((stage) => [stage, darkValue(STAGE_COLOR[stage])]))).toEqual({
      new: "#118AB2",
      qualified: "#FFC145",
      proposal: "#F78C6B",
      negotiation: "#CDD8DB",
      won: "#06D6A0",
      lost: "#6B848C",
    });
  });

  it("each have the spec's dark badge", () => {
    const badges = Object.fromEntries(
      STAGES.map((stage) => {
        const { bg, text } = badgeTokens(STAGE_BADGE[stage]);
        return [stage, [darkValue(bg), darkValue(text)]];
      }),
    );
    expect(badges).toEqual({
      new: ["#0A3244", "#5CC3E6"],
      qualified: ["#3A2C0A", "#FFC145"],
      proposal: ["#3D2218", "#F78C6B"],
      negotiation: ["#CDD8DB", "#073B4C"],
      won: ["#0A3A30", "#06D6A0"],
      lost: ["#15343E", "#A9BCC2"],
    });
    const onColumn = badgeTokens("grey-on-column");
    expect([darkValue(onColumn.bg), darkValue(onColumn.text)]).toEqual(["#000000", "#A9BCC2"]);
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
