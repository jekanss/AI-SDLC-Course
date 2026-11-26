/** A small board for the pipeline's component tests. */
import { STAGES, type Stage } from "@/features/crm/common";
import { boardTotals, expectedRevenue, type Board, type BoardCard } from "./pipelineMath";

export const TODAY = "2026-11-26";

export function card(id: number, name: string, extra: Partial<BoardCard> = {}): BoardCard {
  return {
    id,
    name,
    value: 10_000,
    probability: 50,
    close_date: "2026-12-15",
    late: false,
    organization: { id: 1, name: "Northwind Labs" },
    contact: { id: 7, name: "Ana Ruiz" },
    ...extra,
  };
}

export function makeBoard(cards: Partial<Record<Stage, BoardCard[]>>): Board {
  const columns = STAGES.map((stage) => {
    const list = cards[stage] ?? [];
    return {
      stage,
      count: list.length,
      total_value: list.reduce((sum, c) => sum + c.value, 0),
      expected_revenue: expectedRevenue(list),
      cards: list,
    };
  });
  return { today: TODAY, columns, totals: boardTotals(columns) };
}

/** Three proposals (one late), a negotiation and a won deal. */
export function sampleBoard(): Board {
  return makeBoard({
    proposal: [
      card(1, "Q3 Renewal", { value: 12_500 }),
      card(2, "Fleet Upgrade", { value: 20_000, close_date: "2026-11-02", late: true }),
      card(3, "Site Licence", { value: 1_001 }),
    ],
    negotiation: [card(4, "Data Platform", { value: 40_000, probability: 75 })],
    won: [card(5, "Clinic Scheduling", { value: 99_000, probability: 100 })],
  });
}
