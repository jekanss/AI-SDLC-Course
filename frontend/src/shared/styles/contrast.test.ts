// @vitest-environment node
/**
 * The spec's contrast pairs, worked out from tokens.css in both modes: 4.5:1
 * for text, 3:1 for controls, the focus ring and chart marks (WCAG 2.1 AA).
 */
import { describe, expect, it } from "vitest";
import { tokenValues, type Mode } from "@/shared/test/tokenSheet";

type Token = `--${string}`;

function luminance(hex: string): number {
  const digits = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const channel = parseInt(digits.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Every pair below its minimum, as "fore on back: ratio", so a failure names them all. */
function shortfalls(mode: Mode, pairs: [Token, Token][], minimum: number): string[] {
  const values = tokenValues(mode);
  const value = (name: Token) => {
    const found = values.get(name);
    if (!found || !/^#[0-9a-f]{6}$/i.test(found)) throw new Error(`${name} isn't a solid color in ${mode} mode`);
    return found;
  };
  return pairs
    .map(([fore, back]) => ({ fore, back, ratio: contrast(value(fore), value(back)) }))
    .filter(({ ratio }) => ratio < minimum)
    .map(({ fore, back, ratio }) => `${fore} on ${back}: ${ratio.toFixed(2)}`);
}

function on(fores: Token[], backs: Token[]): [Token, Token][] {
  return fores.flatMap((fore) => backs.map((back): [Token, Token] => [fore, back]));
}

const SURFACES: Token[] = ["--surface-panel", "--surface-page", "--line"];
const TEXT: Token[] = [
  "--text",
  "--text-muted",
  "--text-link",
  "--text-sea-green",
  "--text-marigold",
  "--text-coral",
  "--text-cerulean",
  "--text-raspberry",
];
const BADGES = ["sea-green", "marigold", "coral", "cerulean", "raspberry", "grey", "strong"];
const STAGES: Token[] = [
  "--stage-new",
  "--stage-qualified",
  "--stage-proposal",
  "--stage-negotiation",
  "--stage-won",
  "--stage-lost",
];
const CHARTS: Token[] = ["--chart-revenue-line", "--chart-won", "--chart-lost", "--meter-fill", "--bar-last-month"];

describe("the WCAG ratio", () => {
  it("matches known pairs", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    // The spec's figure for Midnight on white.
    expect(contrast("#073b4c", "#ffffff")).toBeCloseTo(12.08, 1);
  });
});

for (const mode of ["light", "dark"] as const) {
  describe(`in ${mode} mode`, () => {
    it("text reaches 4.5:1 on panels, the page and inputs", () => {
      expect(shortfalls(mode, on(TEXT, SURFACES), 4.5)).toEqual([]);
    });

    it("each badge's text reaches 4.5:1 on its background", () => {
      const pairs = BADGES.map((tone): [Token, Token] => [`--badge-${tone}-text`, `--badge-${tone}-bg`]);
      pairs.push(["--badge-grey-text", "--badge-grey-on-column-bg"]);
      expect(shortfalls(mode, pairs, 4.5)).toEqual([]);
    });

    it("the focus ring reaches 3:1 on the page, panels and inputs", () => {
      expect(shortfalls(mode, on(["--focus-ring"], SURFACES), 3)).toEqual([]);
      expect(shortfalls(mode, [["--focus-ring-on-dark", "--surface-menu"]], 3)).toEqual([]);
    });

    it("the checkbox shows on its panel, and its tick on its fill", () => {
      const pairs: [Token, Token][] = [
        ["--control-check", "--surface-panel"],
        ["--checkbox-on-bg", "--surface-panel"],
        ["--checkbox-on-tick", "--checkbox-on-bg"],
      ];
      expect(shortfalls(mode, pairs, 3)).toEqual([]);
    });

    it("the Negotiation badge, the picked day and the best month's pill reach 4.5:1", () => {
      const pairs: [Token, Token][] = [
        ["--badge-strong-text", "--badge-strong-bg"],
        ["--chart-label-text", "--chart-label-bg"],
      ];
      expect(shortfalls(mode, pairs, 4.5)).toEqual([]);
    });

    it("a stage change's marker shows on its panel, and its arrow on the marker", () => {
      const pairs: [Token, Token][] = [
        ["--marker-stage-bg", "--surface-panel"],
        ["--marker-stage-icon", "--marker-stage-bg"],
      ];
      expect(shortfalls(mode, pairs, 3)).toEqual([]);
    });

    it("buttons, the side menu and messages have readable text", () => {
      const pairs: [Token, Token][] = [
        ["--button-primary-text", "--button-primary-bg"],
        ["--button-secondary-text", "--button-secondary-bg"],
        ["--button-danger-text", "--button-danger-bg"],
        ["--text-on-dark", "--surface-menu"],
        ["--menu-active-text", "--menu-active-bg"],
        ["--message-text", "--message-bg"],
        ["--text", "--column-bg"],
        ["--text-muted", "--column-bg"],
        ["--date-block-text", "--date-block-bg"],
        ["--date-block-overdue-text", "--date-block-overdue-bg"],
      ];
      expect(shortfalls(mode, pairs, 4.5)).toEqual([]);
    });
  });
}

describe("in dark mode only", () => {
  // In light mode the bright stage colors are too faint, so their marks always carry a text label (decision 4).
  it("every stage and chart color reaches 3:1 on black", () => {
    expect(shortfalls("dark", on([...STAGES, ...CHARTS], ["--surface-panel"]), 3)).toEqual([]);
  });

  it("the drop slot's outline reaches 3:1 on the column", () => {
    expect(shortfalls("dark", [["--line-strong", "--column-bg"]], 3)).toEqual([]);
  });
});
