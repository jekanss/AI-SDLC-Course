import * as RadixToggleGroup from "@radix-ui/react-toggle-group";
import type { ReactNode } from "react";
import styles from "./ToggleGroup.module.css";

export type ToggleOption<V extends string> = {
  value: V;
  label: ReactNode;
  /** The accessible name, when the visible label isn't enough. */
  ariaLabel?: string;
  icon?: ReactNode;
  lang?: string;
};

type Props<V extends string> = {
  value: V;
  onValueChange: (value: V) => void;
  options: ToggleOption<V>[];
  label: string;
  labelledBy?: string;
  tone?: "light" | "dark";
  size?: "normal" | "small";
  className?: string;
};

/** One choice from a few, as side-by-side buttons. Radix gives it arrow-key focus. */
export function ToggleGroup<V extends string>({
  value,
  onValueChange,
  options,
  label,
  labelledBy,
  tone = "light",
  size = "normal",
  className,
}: Props<V>) {
  return (
    <RadixToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(next) => {
        // A click on the chosen option would clear it; a choice is always kept.
        if (next) onValueChange(next as V);
      }}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={[styles.group, styles[tone], size === "small" ? styles.small : "", className ?? ""].join(" ")}
    >
      {options.map((option) => (
        <RadixToggleGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.ariaLabel}
          lang={option.lang}
          className={styles.item}
        >
          {option.icon ? (
            <span aria-hidden="true" className={styles.icon}>
              {option.icon}
            </span>
          ) : null}
          {option.label}
        </RadixToggleGroup.Item>
      ))}
    </RadixToggleGroup.Root>
  );
}
