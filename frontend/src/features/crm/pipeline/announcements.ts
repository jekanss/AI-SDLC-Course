/**
 * What the board says to screen readers while a card is moved: picking it up,
 * moving it, dropping it and putting it back, such as "Picked up Q3 Renewal.
 * Column Proposal, position 2 of 5".
 */
import type { TFunction } from "i18next";
import { cardOf, columnOf, placeOf, type Board } from "./pipelineMath";

export type Step = "pickedUp" | "moved" | "dropped" | "cancelled";

export function announce(t: TFunction, step: Step, board: Board, dealId: number): string {
  const place = placeOf(board, dealId);
  const card = cardOf(board, dealId);
  if (!place || !card) return "";
  return t(`pipeline:announce.${step}`, {
    name: card.name,
    stage: t(`common:stages.${place.stage}`),
    position: place.index + 1,
    count: columnOf(board, place.stage).cards.length,
  });
}
