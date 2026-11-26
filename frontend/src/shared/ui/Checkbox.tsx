import * as RadixCheckbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";
import styles from "./Checkbox.module.css";

type Props = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  /** A fuller accessible name, such as "Done: Call Ana back". */
  ariaLabel?: string;
  disabled?: boolean;
};

export function Checkbox({ checked, onCheckedChange, label, ariaLabel, disabled }: Props) {
  const id = `check${useId().replace(/:/g, "")}`;
  return (
    <span className={styles.wrap}>
      <RadixCheckbox.Root
        id={id}
        className={styles.box}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        aria-label={ariaLabel}
        disabled={disabled}
      >
        <RadixCheckbox.Indicator className={styles.indicator}>
          <Check aria-hidden="true" />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
    </span>
  );
}
