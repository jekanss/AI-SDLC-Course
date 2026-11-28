import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useFormat } from "@/shared/lib/format";
import { initials, LateBadge, type Stage } from "@/features/crm/common";
import { MoveMenu } from "./MoveMenu";
import type { BoardCard } from "./pipelineMath";
import styles from "./Card.module.css";

type Ids = {
  name: string;
  value: string;
  organization: string;
  contact: string;
  dateLabel: string;
  date: string;
  late: string;
};

/** What a card shows. The overlay that follows the pointer uses it too, without the link or the ids. */
export function CardBody({
  card,
  today,
  ids,
  children,
}: {
  card: BoardCard;
  today: string;
  ids?: Ids;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation("pipeline");
  const format = useFormat();
  const date =
    card.close_date.slice(0, 4) === today.slice(0, 4) ? format.dayMonth(card.close_date) : format.date(card.close_date);
  return (
    <>
      <div className={styles.top}>
        <span id={ids?.value} className={`num ${styles.value}`}>
          {format.money(card.value)}
        </span>
        {card.contact ? (
          <span className={styles.avatar} aria-hidden="true" title={card.contact.name} translate="no">
            {initials(card.contact.name)}
          </span>
        ) : null}
      </div>
      <h3 className={styles.name}>
        {ids ? (
          <Link id={ids.name} to={`/deals/${card.id}`} className={styles.link} translate="no" draggable={false}>
            {card.name}
          </Link>
        ) : (
          <span translate="no">{card.name}</span>
        )}
      </h3>
      {card.organization ? (
        <p id={ids?.organization} className={styles.organization} translate="no">
          {card.organization.name}
        </p>
      ) : null}
      {card.contact && ids ? (
        <span id={ids.contact} className="visually-hidden">
          {t("card.contact", { name: card.contact.name })}
        </span>
      ) : null}
      <div className={styles.bottom}>
        <span className={[styles.date, card.late ? styles.late : ""].join(" ")}>
          <CalendarDays className={styles.dateIcon} aria-hidden="true" />
          {ids ? (
            <span id={ids.dateLabel} className="visually-hidden">
              {t("card.closeDate")}
            </span>
          ) : null}
          <time id={ids?.date} className="num" dateTime={card.close_date}>
            {date}
          </time>
        </span>
        {card.late ? (
          <span id={ids?.late}>
            <LateBadge />
          </span>
        ) : null}
        {children}
      </div>
    </>
  );
}

type Props = {
  card: BoardCard;
  stage: Stage;
  index: number;
  /** The number of cards in its column. */
  count: number;
  today: string;
  /** Picked up with the keyboard. */
  held: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLElement>, id: number) => void;
  onOpen: (id: number) => void;
  onMove: (id: number, stage: Stage, index: number) => void;
  /** Puts the focus on the card once a move from its menu has been drawn. */
  onFocusAfterMove: (id: number) => void;
};

/**
 * A deal on the board. The card is the drag handle and a Tab stop; its name is
 * a link, and its **Move** button comes after it. Space or Enter picks it up,
 * and M opens the Move menu.
 */
export function Card({ card, stage, index, count, today, held, onKeyDown, onOpen, onMove, onFocusAfterMove }: Props) {
  const { t } = useTranslation("pipeline");
  const [menuOpen, setMenuOpen] = useState(false);
  const id = useId();
  const ids: Ids = {
    name: `${id}-name`,
    value: `${id}-value`,
    organization: `${id}-organization`,
    contact: `${id}-contact`,
    dateLabel: `${id}-date-label`,
    date: `${id}-date`,
    late: `${id}-late`,
  };
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { stage },
    attributes: { role: "article", roleDescription: t("card.role") },
  });

  const labelledBy = [
    ids.name,
    ids.value,
    card.organization ? ids.organization : null,
    card.contact ? ids.contact : null,
    ids.dateLabel,
    ids.date,
    card.late ? ids.late : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    // The card is the spec's drag handle and a Tab stop, and a click opens the deal. An interactive
    // role would hide its name link and Move button inside it from screen readers (axe's nested-interactive).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-labelledby={labelledBy}
      data-card={card.id}
      className={[styles.card, isDragging ? styles.slot : "", held ? styles.held : ""].join(" ")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={(event) => {
        // The Move menu sits in a portal, and React passes its clicks up to the card.
        const target = event.target as Element;
        if (!event.currentTarget.contains(target) || target.closest("a, button")) return;
        onOpen(card.id);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (!held && (event.key === "m" || event.key === "M") && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          setMenuOpen(true);
          return;
        }
        onKeyDown(event, card.id);
      }}
    >
      <CardBody card={card} today={today} ids={ids}>
        <MoveMenu
          name={card.name}
          stage={stage}
          index={index}
          count={count}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onMove={(to, at) => onMove(card.id, to, at)}
          onMovedFocus={() => onFocusAfterMove(card.id)}
        />
      </CardBody>
    </article>
  );
}

/** The card that follows the pointer while it's dragged, tilted by 2° with a deeper shadow. */
export function CardOverlay({ card, today }: { card: BoardCard; today: string }) {
  return (
    <div className={`${styles.card} ${styles.lifted}`} aria-hidden="true">
      <CardBody card={card} today={today} />
    </div>
  );
}
