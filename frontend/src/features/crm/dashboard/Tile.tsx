import { useId, type ReactNode } from "react";
import { Tooltip } from "@/shared/ui/Tooltip";
import styles from "./Tile.module.css";

type Props = {
  label: string;
  icon: ReactNode;
  /** The figure as shown, such as "$2.0M". */
  short: string;
  /** The full figure, such as "$2,033,500", for the tooltip and the accessible name. */
  full: string;
  note: ReactNode;
  children?: ReactNode;
};

/** One of the dashboard's four tiles: a label, a large figure, a second line and a small picture. */
export function Tile({ label, icon, short, full, note, children }: Props) {
  const labelId = `tile${useId().replace(/:/g, "")}`;
  return (
    <section className={styles.tile} aria-labelledby={labelId}>
      <div className={styles.label}>
        <h2 id={labelId} className={styles.labelText}>
          {label}
        </h2>
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      </div>
      <Tooltip content={full}>
        {/* Focusable, so the tooltip with the full amount shows from the keyboard too (spec, Tile). */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable only to show the tooltip, so not a button */}
        <p className={styles.figure} tabIndex={0} data-figure="">
          <span aria-hidden="true">{short}</span>
          <span className="visually-hidden">{full}</span>
        </p>
      </Tooltip>
      <div className={styles.note}>{note}</div>
      <div className={styles.viz}>{children}</div>
    </section>
  );
}
