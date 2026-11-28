import {
  closestCenter,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { Stage } from "@/features/crm/common";
import { announce, type Step } from "./announcements";
import { Card, CardOverlay } from "./Card";
import { Column, stageOfColumnId } from "./Column";
import { cardOf, columnOf, moveCard, nextStage, placeOf, type Board as BoardData, type Place } from "./pipelineMath";
import { useMoveDeal } from "./useMoveDeal";
import styles from "./Board.module.css";

// dnd-kit's own live region stays quiet: the board says each step in its own words.
const QUIET: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

const PICK_UP_KEYS = [" ", "Enter"];
const ARROW_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

/** The board with a held card moved one step by an arrow key, or null when it can't go that way. */
function arrowMove(board: BoardData, id: number, place: Place, key: string): BoardData | null {
  if (key === "ArrowUp" || key === "ArrowDown") {
    const index = place.index + (key === "ArrowUp" ? -1 : 1);
    if (index < 0 || index >= columnOf(board, place.stage).cards.length) return null;
    return moveCard(board, id, place.stage, index);
  }
  const stage = nextStage(board, place.stage, key === "ArrowLeft" ? -1 : 1);
  return stage ? moveCard(board, id, stage, place.index) : null;
}

type Props = {
  board: BoardData;
  onAdd: (stage: Stage) => void;
};

/**
 * The six columns. A card can be dragged with the mouse (dnd-kit, with its
 * multiple-containers set-up), or picked up with Space or Enter and moved with
 * the arrow keys. While it moves, the board shows a preview built with
 * `pipelineMath`; the move is saved when it's dropped.
 */
export function Board({ board, onAdd }: Props) {
  const { t } = useTranslation("pipeline");
  const navigate = useNavigate();
  const sendMove = useMoveDeal();

  /** The board as it looks during a move, before the move is in the cache. */
  const [preview, setPreview] = useState<BoardData | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [focusRequest, setFocusRequest] = useState<{ id: number } | null>(null);

  const shown = preview ?? board;
  // The collision detection runs outside React's renders, so it reads the board from a ref.
  const shownRef = useRef(shown);
  useLayoutEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  // After a drop the preview stays until the cache has the move, so the card
  // never jumps back for a moment.
  const settlingFrom = useRef<BoardData | null>(null);
  useEffect(() => {
    if (settlingFrom.current && board !== settlingFrom.current) {
      settlingFrom.current = null;
      setPreview(null);
    }
  }, [board]);

  // The card keeps the focus as it moves, even into another column.
  useLayoutEffect(() => {
    if (!focusRequest) return;
    const element = document.querySelector<HTMLElement>(`[data-card="${focusRequest.id}"]`);
    if (!element) return;
    if (document.activeElement !== element) element.focus({ preventScroll: true });
    element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [focusRequest, shown]);

  const say = useCallback((step: Step, on: BoardData, id: number) => setAnnouncement(announce(t, step, on, id)), [t]);

  /** Saves a move, starting from the board in the cache. */
  const commit = useCallback(
    (id: number, stage: Stage, index: number) => {
      const next = moveCard(board, id, stage, index);
      const from = placeOf(board, id);
      const to = placeOf(next, id);
      if (!from || !to || (from.stage === to.stage && from.index === to.index)) {
        setPreview(null);
        return;
      }
      settlingFrom.current = board;
      setPreview(next);
      sendMove(id, to.stage, to.index);
    },
    [board, sendMove],
  );

  // ---------------------------------------------------------------- keyboard

  const cancelHold = useCallback(() => {
    if (held === null) return;
    say("cancelled", board, held);
    setHeld(null);
    setPreview(null);
    setFocusRequest({ id: held });
  }, [held, board, say]);

  // A click anywhere else puts a held card back.
  useEffect(() => {
    if (held === null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest(`[data-card="${held}"]`)) cancelHold();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [held, cancelHold]);

  const onCardKeyDown = (event: KeyboardEvent<HTMLElement>, id: number) => {
    const { key } = event;
    if (held === null) {
      if (PICK_UP_KEYS.includes(key) && dragged === null) {
        event.preventDefault();
        setHeld(id);
        setPreview(board);
        say("pickedUp", board, id);
      }
      return;
    }
    if (held !== id) return;
    const place = placeOf(shown, id)!;
    const step = (next: BoardData) => {
      setPreview(next);
      say("moved", next, id);
      setFocusRequest({ id });
    };

    if (PICK_UP_KEYS.includes(key)) {
      event.preventDefault();
      setHeld(null);
      say("dropped", shown, id);
      commit(id, place.stage, place.index);
      setFocusRequest({ id });
    } else if (key === "Escape") {
      event.preventDefault();
      cancelHold();
    } else if (ARROW_KEYS.includes(key)) {
      event.preventDefault();
      const next = arrowMove(shown, id, place, key);
      if (next) step(next);
    } else if (key === "Tab") {
      cancelHold();
    }
  };

  // ------------------------------------------------------------------- mouse

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);
  const justDragged = useRef(false);

  useEffect(() => {
    requestAnimationFrame(() => {
      movedToNewColumn.current = false;
    });
  }, [preview]);

  // As in dnd-kit's multiple-containers example: the card under the pointer,
  // or else the nearest card of the column under it, or the empty column.
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointer = pointerWithin(args);
      const hits = pointer.length > 0 ? pointer : rectIntersection(args);
      const overCard = hits.find((hit) => stageOfColumnId(hit.id) === null);
      if (overCard) {
        lastOver.current = overCard.id;
        return [overCard];
      }
      const overColumn = hits[0];
      if (overColumn) {
        const ids = columnOf(shownRef.current, stageOfColumnId(overColumn.id)!).cards.map((card) => card.id);
        if (ids.length > 0) {
          const nearest = closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter((container) => ids.includes(Number(container.id))),
          })[0];
          if (nearest) {
            lastOver.current = nearest.id;
            return [nearest];
          }
        }
        lastOver.current = overColumn.id;
        return [overColumn];
      }
      // While a card settles into a new column, keep the last target.
      if (movedToNewColumn.current && dragged !== null) lastOver.current = dragged;
      return lastOver.current !== null ? [{ id: lastOver.current }] : [];
    },
    [dragged],
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    if (held !== null) cancelHold();
    setDragged(Number(active.id));
    setPreview(board);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const id = Number(active.id);
    setPreview((current) => {
      const base = current ?? board;
      const from = placeOf(base, id);
      const overStage = stageOfColumnId(over.id) ?? placeOf(base, Number(over.id))?.stage;
      if (!from || !overStage || overStage === from.stage) return base;
      const target = columnOf(base, overStage).cards;
      let index = target.length;
      if (stageOfColumnId(over.id) === null) {
        const overIndex = target.findIndex((card) => card.id === Number(over.id));
        const translated = active.rect.current.translated;
        const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
        index = overIndex + (below ? 1 : 0);
      }
      movedToNewColumn.current = true;
      return moveCard(base, id, overStage, index);
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = Number(active.id);
    setDragged(null);
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
    if (!over) {
      setPreview(null);
      return;
    }
    let final = shown;
    const place = placeOf(final, id);
    const overId = Number(over.id);
    if (place && stageOfColumnId(over.id) === null && overId !== id) {
      const overPlace = placeOf(final, overId);
      if (overPlace && overPlace.stage === place.stage) final = moveCard(final, id, place.stage, overPlace.index);
    }
    const to = placeOf(final, id);
    if (!to) {
      setPreview(null);
      return;
    }
    say("dropped", final, id);
    commit(id, to.stage, to.index);
  };

  const onDragCancel = () => {
    setDragged(null);
    setPreview(null);
  };

  const draggedCard = dragged !== null ? cardOf(shown, dragged) : null;
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        accessibility={{ announcements: QUIET, screenReaderInstructions: { draggable: t("card.instructions") } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <div className={styles.wrap}>
          <div className={styles.board}>
            {shown.columns.map((column) => (
              <Column key={column.stage} column={column} onAdd={onAdd}>
                {column.cards.map((card, index) => (
                  <li key={card.id}>
                    <Card
                      card={card}
                      stage={column.stage}
                      index={index}
                      count={column.cards.length}
                      today={board.today}
                      held={held === card.id}
                      onKeyDown={onCardKeyDown}
                      onOpen={(id) => {
                        if (!justDragged.current && held === null) navigate(`/deals/${id}`);
                      }}
                      onMove={(id, stage, at) => {
                        commit(id, stage, at);
                        const next = moveCard(board, id, stage, at);
                        if (placeOf(next, id)) say("moved", next, id);
                      }}
                      onFocusAfterMove={(id) => setFocusRequest({ id })}
                    />
                  </li>
                ))}
              </Column>
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
          {draggedCard ? <CardOverlay card={draggedCard} today={board.today} /> : null}
        </DragOverlay>
      </DndContext>
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true" data-announcer="">
        {announcement}
      </div>
    </>
  );
}
