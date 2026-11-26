import type { ReactNode } from "react";
import styles from "./Details.module.css";

export type Detail = { label: string; value: ReactNode; wide?: boolean };

/** A record's details, as label and value pairs. */
export function Details({ items }: { items: Detail[] }) {
  return (
    <dl className={styles.list}>
      {items.map((item) => (
        <div key={item.label} className={[styles.item, item.wide ? styles.wide : ""].join(" ")}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.value}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
