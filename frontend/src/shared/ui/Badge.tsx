import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Badge.module.css";

export type BadgeTone =
  | "sea-green"
  | "marigold"
  | "coral"
  | "cerulean"
  | "raspberry"
  | "grey"
  | "grey-on-column"
  | "midnight";

type Props = HTMLAttributes<HTMLSpanElement> & { tone: BadgeTone; children: ReactNode };

/** A pale tint of the color, with its dark shade as text. */
export function Badge({ tone, className, children, ...rest }: Props) {
  return (
    <span className={[styles.badge, styles[tone], className ?? ""].join(" ")} data-tone={tone} {...rest}>
      {children}
    </span>
  );
}
