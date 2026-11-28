/** Small pieces that tables and record pages share. */
import { CalendarDays } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useFormat } from "@/shared/lib/format";
import { LateBadge } from "./badges";
import { recordPath, type RecordKind, type Ref } from "./records";
import styles from "./cells.module.css";

/** A record's name as a link to its page. Record data is never translated. */
export function RecordLink({ kind, id, children }: { kind: RecordKind; id: number; children: ReactNode }) {
  return (
    <Link to={recordPath(kind, id)} className={styles.link} translate="no">
      {children}
    </Link>
  );
}

export function RefLink({ kind, value }: { kind: RecordKind; value: Ref | null | undefined }) {
  if (!value)
    return (
      <span className={styles.none} aria-hidden="true">
        —
      </span>
    );
  return (
    <RecordLink kind={kind} id={value.id}>
      {value.name}
    </RecordLink>
  );
}

/** Record text, such as an email or a job title. */
export function Data({ children }: { children: ReactNode }) {
  if (children === null || children === undefined || children === "") {
    return (
      <span className={styles.none} aria-hidden="true">
        —
      </span>
    );
  }
  return <span translate="no">{children}</span>;
}

export function Money({ value }: { value: number }) {
  const format = useFormat();
  return <span className="num">{format.money(value)}</span>;
}

export function Percent({ value }: { value: number }) {
  const format = useFormat();
  return <span className="num">{format.percent(value)}</span>;
}

/** A close date, in dark Raspberry with a "Late" badge when the deal is late. */
export function CloseDate({ date, late, icon = false }: { date: string; late: boolean; icon?: boolean }) {
  const format = useFormat();
  return (
    <span className={[styles.date, late ? styles.late : ""].join(" ")}>
      {icon ? <CalendarDays aria-hidden="true" className={styles.dateIcon} /> : null}
      <span className="num">{format.date(date)}</span>
      {late ? <LateBadge /> : null}
    </span>
  );
}
