import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

type Props = {
  title: ReactNode;
  /** A line above the title, such as the dashboard's greeting. */
  before?: ReactNode;
  /** Beside the title, such as today's date. */
  beside?: ReactNode;
  /** A short line of context under the title, such as "148 contacts". */
  context?: ReactNode;
  /** Figures shown before the actions, such as the pipeline's totals. */
  figures?: ReactNode;
  actions?: ReactNode;
};

/** The page's title, its line of context and its main button. */
export function PageHeader({ title, before, beside, context, figures, actions }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.text}>
        {before}
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{title}</h1>
          {beside ? <span className={styles.beside}>{beside}</span> : null}
        </div>
        {context ? <p className={styles.context}>{context}</p> : null}
      </div>
      {figures || actions ? (
        <div className={styles.side}>
          {figures}
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </div>
      ) : null}
    </header>
  );
}
