import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { render } from "@/shared/test/render";
import { bestMonthIndex, niceTicks, wonLostTicks, wordsInEqualColumns } from "./chartMath";
import { FunnelPanel } from "./FunnelPanel";
import { RevenuePanel } from "./RevenuePanel";
import { sampleDashboard } from "./testDashboard";
import { WonLostPanel } from "./WonLostPanel";

const bodyRows = (table: HTMLElement) => within(table).getAllByRole("row").slice(1);
const texts = (row: HTMLElement) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent);

describe("a chart panel", () => {
  it("swaps the chart for a 12-row table with Table, and back, with aria-pressed following", async () => {
    const { user, container } = render(<RevenuePanel data={sampleDashboard()} />);
    const panel = screen.getByRole("region", { name: "Revenue won, month by month" });
    expect(panel).toHaveTextContent("$1,086,200 over the last 12 months · best month October");
    const button = within(panel).getByRole("button", { name: "Table" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector('[data-chart="revenue"]')).not.toBeNull();
    expect(within(panel).queryByRole("table")).toBeNull();

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    const table = within(panel).getByRole("table", { name: "Revenue won, month by month" });
    const rows = bodyRows(table);
    expect(rows).toHaveLength(12);
    expect(texts(rows[0])).toEqual(["December 2025", "$52,000"]);
    expect(texts(rows[11])).toEqual(["November 2026 (so far)", "$118,400"]);
    expect(container.querySelector('[data-chart="revenue"]')).toBeNull();

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(within(panel).queryByRole("table")).toBeNull();
    expect(container.querySelector('[data-chart="revenue"]')).not.toBeNull();
  });

  it("gives the won and lost chart a table of 12 months, with its key", async () => {
    const { user } = render(<WonLostPanel data={sampleDashboard()} />);
    const panel = screen.getByRole("region", { name: "Deals won, month by month" });
    expect(within(panel).getByRole("list")).toHaveTextContent("WonLost");
    await user.click(within(panel).getByRole("button", { name: "Table" }));
    const rows = bodyRows(within(panel).getByRole("table"));
    expect(rows).toHaveLength(12);
    expect(texts(rows[1])).toEqual(["January 2026", "2", "2"]);
  });

  it("gives the funnel a table of its five stages", async () => {
    const { user } = render(<FunnelPanel data={sampleDashboard()} />);
    const panel = screen.getByRole("region", { name: "Funnel" });
    await user.click(within(panel).getByRole("button", { name: "Table" }));
    const rows = bodyRows(within(panel).getByRole("table"));
    expect(rows.map((row) => texts(row)[0])).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won"]);
    expect(texts(rows[4])).toEqual(["Won", "$1,086,200", "30"]);
  });

  it("is read in Spanish too", async () => {
    await i18n.changeLanguage("es");
    const { user } = render(<RevenuePanel data={sampleDashboard()} />);
    const panel = screen.getByRole("region", { name: "Ingresos ganados, mes a mes" });
    await user.click(within(panel).getByRole("button", { name: "Tabla" }));
    expect(texts(bodyRows(within(panel).getByRole("table"))[11])).toEqual([
      "Noviembre de 2026 (hasta hoy)",
      "USD 118,400",
    ]);
  });
});

describe("the charts' sums", () => {
  it("picks round ticks", () => {
    expect(niceTicks(141_700)).toEqual([0, 50_000, 100_000, 150_000]);
    expect(niceTicks(461_000)).toEqual([0, 200_000, 400_000, 600_000]);
    expect(niceTicks(0)).toEqual([0, 1, 2, 3]);
  });

  it("finds the best month, or none", () => {
    expect(bestMonthIndex(sampleDashboard().months)).toBe(10);
    expect(bestMonthIndex([{ revenue: 0 }, { revenue: 0 }])).toBe(-1);
    expect(bestMonthIndex([{ revenue: 5 }, { revenue: 5 }])).toBe(0);
  });

  it("puts even ticks around zero for won and lost", () => {
    expect(wonLostTicks(3, 2)).toEqual([-2, 0, 2, 4]);
    expect(wonLostTicks(0, 0)).toEqual([-2, 0, 2]);
    expect(wonLostTicks(12, 3)).toEqual([-4, 0, 4, 8, 12]);
  });

  it("puts the open pipeline's words in equal columns when a stage's words don't fit its part", () => {
    const values = [412_000, 538_500, 611_000, 472_000];
    expect(wordsInEqualColumns(values)).toBe(false);
    expect(wordsInEqualColumns([100_000, ...values.slice(1)])).toBe(true);
    // Measured in the browser: Negotiation's words need 133 px, and its part is 95 px wide.
    expect(wordsInEqualColumns(values, { words: [74, 118, 110, 133], parts: [104, 136, 155, 95] })).toBe(true);
    expect(wordsInEqualColumns(values, { words: [74, 118, 110, 90], parts: [104, 136, 155, 95] })).toBe(false);
    // Nothing measured, as in jsdom: the shares decide.
    expect(wordsInEqualColumns(values, { words: [0, 0, 0, 0], parts: [0, 0, 0, 0] })).toBe(false);
  });
});
