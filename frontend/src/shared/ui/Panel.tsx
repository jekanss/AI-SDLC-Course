import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Panel.module.css";

type Props = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  title?: ReactNode;
  /** The title's id, so the panel is named by it. */
  titleId?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  as?: "section" | "div" | "article";
  padded?: boolean;
  children?: ReactNode;
};

/** A white panel with rounded corners and no outline. */
export function Panel({
  title,
  titleId,
  subtitle,
  actions,
  as: Tag = "section",
  padded = true,
  className,
  children,
  ...rest
}: Props) {
  return (
    <Tag
      className={[styles.panel, padded ? styles.padded : "", className ?? ""].join(" ")}
      aria-labelledby={title && titleId ? titleId : undefined}
      {...rest}
    >
      {title || actions ? (
        <div className={styles.head}>
          <div>
            {title ? (
              <h2 className={styles.title} id={titleId}>
                {title}
              </h2>
            ) : null}
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
