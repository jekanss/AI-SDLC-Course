/**
 * Moving a card in the board data and working out the totals again, for the
 * optimistic update. It copies the backend's rules (`backend/crm/rules.py`
 * and `deals/service.py`), and its tests use the same cases.
 */
import type { Schemas } from "@/shared/api/client";
import { isOpen, OPEN_STAGES, USUAL_PROBABILITY, type Stage } from "@/features/crm/common";

export type Board = Schemas["Board"];
export type BoardColumn = Schemas["Column"];
export type BoardCard = Schemas["Card"];

/** Where a card is: its column and its index there, where 0 is the top. */
export type Place = { stage: Stage; index: number };

/** The sum of value × probability, rounded once, with halves going up. */
export function expectedRevenue(cards: readonly Pick<BoardCard, "value" | "probability">[]): number {
  const hundredths = cards.reduce((sum, card) => sum + card.value * card.probability, 0);
  return Math.floor((hundredths + 50) / 100);
}

export function placeOf(board: Board, dealId: number): Place | null {
  for (const column of board.columns) {
    const index = column.cards.findIndex((card) => card.id === dealId);
    if (index !== -1) return { stage: column.stage, index };
  }
  return null;
}

export function columnOf(board: Board, stage: Stage): BoardColumn {
  return board.columns.find((column) => column.stage === stage)!;
}

export function cardOf(board: Board, dealId: number): BoardCard | null {
  for (const column of board.columns) {
    const card = column.cards.find((c) => c.id === dealId);
    if (card) return card;
  }
  return null;
}

function withTotals(stage: Stage, cards: BoardCard[]): BoardColumn {
  return {
    stage,
    count: cards.length,
    total_value: cards.reduce((sum, card) => sum + card.value, 0),
    expected_revenue: expectedRevenue(cards),
    cards,
  };
}

/** The board's totals count the open deals only: Won and Lost are left out. */
export function boardTotals(columns: readonly BoardColumn[]): Board["totals"] {
  const open = columns
    .filter((column) => (OPEN_STAGES as readonly Stage[]).includes(column.stage))
    .flatMap((c) => c.cards);
  return {
    open_value: open.reduce((sum, card) => sum + card.value, 0),
    expected_revenue: expectedRevenue(open),
    open_deals: open.length,
  };
}

/**
 * Moves a deal to `index` in `stage`'s column, as `POST /api/deals/{id}/move`
 * does. `index` is the place once the card has left its old one, and it's
 * clamped to the column's length. A move to another stage gives the card that
 * stage's usual probability, and works out again whether it's late. The board
 * passed in isn't changed.
 */
export function moveCard(board: Board, dealId: number, stage: Stage, index: number): Board {
  const from = placeOf(board, dealId);
  if (!from) return board;
  const card = columnOf(board, from.stage).cards[from.index];
  const moved: BoardCard =
    from.stage === stage
      ? card
      : {
          ...card,
          probability: USUAL_PROBABILITY[stage],
          late: isOpen(stage) && card.close_date < board.today,
        };

  const columns = board.columns.map((column) => {
    if (column.stage !== from.stage && column.stage !== stage) return column;
    const cards = column.cards.filter((c) => c.id !== dealId);
    if (column.stage === stage) {
      const at = Math.min(Math.max(index, 0), cards.length);
      cards.splice(at, 0, moved);
    }
    return withTotals(column.stage, cards);
  });
  return { ...board, columns, totals: boardTotals(columns) };
}

/** The stage beside `stage`, to the left (-1) or the right (+1), or null at the ends. */
export function nextStage(board: Board, stage: Stage, step: -1 | 1): Stage | null {
  const at = board.columns.findIndex((column) => column.stage === stage);
  return board.columns[at + step]?.stage ?? null;
}
