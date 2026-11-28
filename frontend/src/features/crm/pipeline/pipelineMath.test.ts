import { describe, expect, it } from "vitest";
import { STAGES, type Stage } from "@/features/crm/common";
import { boardTotals, expectedRevenue, moveCard, placeOf, type Board, type BoardCard } from "./pipelineMath";

let nextId = 1;
function card(name: string, value: number, probability: number, close_date = "2026-11-26"): BoardCard {
  return { id: nextId++, name, value, probability, close_date, late: false, organization: null, contact: null };
}

/** The board of `backend/tests/crm/test_pipeline.py`. */
function makeBoard(cards: Partial<Record<Stage, BoardCard[]>>): Board {
  const columns = STAGES.map((stage) => {
    const list = cards[stage] ?? [];
    return {
      stage,
      count: list.length,
      total_value: list.reduce((s, c) => s + c.value, 0),
      expected_revenue: expectedRevenue(list),
      cards: list,
    };
  });
  return { today: "2026-11-26", columns, totals: boardTotals(columns) };
}

function setUp() {
  nextId = 1;
  const p1 = card("P1", 10_000, 50);
  const p2 = card("P2", 20_000, 50);
  const p3 = card("P3", 1_001, 50);
  const n1 = card("N1", 40_000, 75);
  const w1 = card("W1", 99_000, 100);
  const l1 = card("L1", 77_000, 0);
  const board = makeBoard({ proposal: [p1, p2, p3], negotiation: [n1], won: [w1], lost: [l1] });
  return { board, p1, p2, p3, n1, w1, l1 };
}

const ids = (board: Board, stage: Stage) => board.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id);
const column = (board: Board, stage: Stage) => board.columns.find((c) => c.stage === stage)!;

describe("expectedRevenue", () => {
  it("sums first and rounds once, with halves going up", () => {
    expect(expectedRevenue([{ value: 1_001, probability: 50 }])).toBe(501);
    expect(
      expectedRevenue([
        { value: 10_000, probability: 50 },
        { value: 20_000, probability: 50 },
        { value: 1_001, probability: 50 },
      ]),
    ).toBe(15_501);
    expect(expectedRevenue([{ value: 1, probability: 49 }])).toBe(0);
    expect(expectedRevenue([])).toBe(0);
  });
});

describe("the totals", () => {
  it("leave out Won and Lost", () => {
    const { board } = setUp();
    const proposal = column(board, "proposal");
    expect([proposal.count, proposal.total_value, proposal.expected_revenue]).toEqual([3, 31_001, 15_501]);
    expect(board.totals).toEqual({ open_value: 71_001, expected_revenue: 45_501, open_deals: 4 });
  });

  it("change after each move", () => {
    const { board, p1 } = setUp();
    const moved = moveCard(board, p1.id, "negotiation", 1);
    expect(column(moved, "proposal")).toMatchObject({ count: 2, total_value: 21_001, expected_revenue: 10_501 });
    expect(column(moved, "negotiation")).toMatchObject({ count: 2, total_value: 50_000, expected_revenue: 37_500 });
    expect(moved.totals).toEqual({ open_value: 71_001, expected_revenue: 48_001, open_deals: 4 });

    const won = moveCard(moved, p1.id, "won", 0);
    expect(won.totals).toEqual({ open_value: 61_001, expected_revenue: 40_501, open_deals: 3 });
    expect(column(won, "won")).toMatchObject({ count: 2, total_value: 109_000 });
  });
});

describe("moveCard", () => {
  it("moves a card up and down within its column", () => {
    const { board, p1, p2, p3 } = setUp();
    const up = moveCard(board, p3.id, "proposal", 0);
    expect(ids(up, "proposal")).toEqual([p3.id, p1.id, p2.id]);
    const down = moveCard(up, p3.id, "proposal", 2);
    expect(ids(down, "proposal")).toEqual([p1.id, p2.id, p3.id]);
  });

  it("keeps a probability set by hand within its column", () => {
    const { board, p2 } = setUp();
    const handSet = moveCard(board, p2.id, "proposal", 1);
    const p2Hand = {
      ...handSet,
      columns: handSet.columns.map((c) => ({
        ...c,
        cards: c.cards.map((x) => (x.id === p2.id ? { ...x, probability: 65 } : x)),
      })),
    };
    expect(column(moveCard(p2Hand, p2.id, "proposal", 0), "proposal").cards[0].probability).toBe(65);
  });

  it("renumbers both columns across a move, with the new stage's probability", () => {
    const { board, p1, p2, p3, n1 } = setUp();
    const handSet = {
      ...board,
      columns: board.columns.map((c) => ({
        ...c,
        cards: c.cards.map((x) => (x.id === p1.id ? { ...x, probability: 65 } : x)),
      })),
    };
    const moved = moveCard(handSet, p1.id, "negotiation", 1);
    expect(ids(moved, "proposal")).toEqual([p2.id, p3.id]);
    expect(ids(moved, "negotiation")).toEqual([n1.id, p1.id]);
    expect(column(moved, "negotiation").cards[1].probability).toBe(75);
    expect(placeOf(moved, p1.id)).toEqual({ stage: "negotiation", index: 1 });
  });

  it("puts the card last for an index beyond the end, and first for one below zero", () => {
    const { board, p1, n1 } = setUp();
    expect(ids(moveCard(board, p1.id, "negotiation", 50), "negotiation")).toEqual([n1.id, p1.id]);
    expect(ids(moveCard(board, p1.id, "new", 9), "new")).toEqual([p1.id]);
    expect(ids(moveCard(board, p1.id, "negotiation", -3), "negotiation")).toEqual([p1.id, n1.id]);
  });

  it("changes nothing for the same place", () => {
    const { board, p2 } = setUp();
    expect(moveCard(board, p2.id, "proposal", 1)).toEqual(board);
  });

  it("works out again whether the card is late", () => {
    nextId = 1;
    const old = card("Old", 5_000, 50, "2026-10-01");
    const board = makeBoard({ proposal: [{ ...old, late: true }] });
    const lost = moveCard(board, old.id, "lost", 0);
    expect(column(lost, "lost").cards[0]).toMatchObject({ late: false, probability: 0 });
    const back = moveCard(lost, old.id, "qualified", 0);
    expect(column(back, "qualified").cards[0]).toMatchObject({ late: true, probability: 25 });
  });

  it("doesn't change the board passed in", () => {
    const { board, p1 } = setUp();
    const before = JSON.stringify(board);
    moveCard(board, p1.id, "won", 0);
    expect(JSON.stringify(board)).toBe(before);
  });

  it("leaves the board alone for a deal that isn't on it", () => {
    const { board } = setUp();
    expect(moveCard(board, 999, "won", 0)).toBe(board);
  });
});
