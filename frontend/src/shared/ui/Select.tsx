import * as RadixSelect from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { forwardRef, type ReactNode } from "react";
import type { ControlProps } from "./Field";
import styles from "./Select.module.css";

export type SelectOption = { value: string; label: ReactNode; textValue?: string };

type Props = Partial<ControlProps> & {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  onBlur?: () => void;
  disabled?: boolean;
};

/** A Radix Select, styled like the inputs. */
export const Select = forwardRef<HTMLButtonElement, Props>(function Select(
  { value, onValueChange, options, onBlur, disabled, ...control },
  ref,
) {
  const current = options.find((option) => option.value === value);
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <RadixSelect.Trigger ref={ref} className={styles.trigger} onBlur={onBlur} {...control}>
        <RadixSelect.Value>{current?.label}</RadixSelect.Value>
        <RadixSelect.Icon className={styles.icon}>
          <ChevronDown aria-hidden="true" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className={styles.content} position="popper" sideOffset={6}>
          <RadixSelect.Viewport className={styles.viewport}>
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                textValue={option.textValue}
                className={styles.item}
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className={styles.indicator}>
                  <Check aria-hidden="true" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
});
