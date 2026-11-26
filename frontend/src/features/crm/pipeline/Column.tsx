import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useFormat } from "@/shared/lib/format";
import { IconButton } from "@/shared/ui/IconButton";
import { isOpen, StageBadge, type Stage } from "@/features/crm/common";
import type { BoardColumn } from "./pipelineMath";
import styles from "./Column.module.css";

/** The droppable id of a column, so an empty column takes a card too. */
export const columnId = (stage: Stage) => `column:${stage}`;
export const stageOfColumnId = (id: string | number): Stage | null =>
  typeof id === "string" && id.startsWith("column:") ? (id.slice(7) as Stage) : null;

type Props = {
  column: BoardColumn;
  onAdd: (stage: Stage) => void;
  /** The cards, drawn by the board. */
  children: ReactNode;
};

/**
 * One stage: its badge, its number of deals, a **+** that adds a deal at this
 * stage, its total value and its expected revenue, or "Not in the open totals"
 * in Won and Lost. Its cards scroll on their own.
 */
export function Column({ column, onAdd, children }: Props) {
  const { t } = useTranslation("pipeline");
  const format = useFormat();
  const headingId = useId();
  const { stage } = column;
  const { setNodeRef } = useDroppable({ id: columnId(stage), data: { stage } });
  const stageName = t(`common:stages.${stage}`);

  return (
    <section ref={setNodeRef} className={styles.column} aria-labelledby={headingId} data-stage={stage}>
      <div className={styles.head}>
        <div className={styles.top}>
          <h2 id={headingId} className={styles.heading}>
            <StageBadge stage={stage} onColumn />
          </h2>
          <span className={styles.count}>
            <span aria-hidden="true">{column.count}</span>
            <span className="visually-hidden">{t("column.count", { count: column.count })}</span>
          </span>
          <IconButton
            label={t("column.add", { stage: stageName })}
            icon={<Plus />}
            tone="column"
            size="small"
            className={styles.add}
            onClick={() => onAdd(stage)}
          />
        </div>
        <p className={`num ${styles.total}`}>
          <span className="visually-hidden">{t("column.total")} </span>
          {format.money(column.total_value)}
        </p>
        <p className={styles.expected}>
          {isOpen(stage) ? (
            <Trans
              t={t}
              i18nKey="column.expected"
              components={{ value: <b className="num">{format.money(column.expected_revenue)}</b> }}
            />
          ) : (
            t("column.notInTotals")
          )}
        </p>
      </div>
      <SortableContext id={stage} items={column.cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
        <ul className={styles.cards} aria-labelledby={headingId}>
          {children}
        </ul>
      </SortableContext>
    </section>
  );
}
