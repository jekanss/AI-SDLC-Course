import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCombobox } from "downshift";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ControlProps } from "./Field";
import styles from "./RecordPicker.module.css";

export type PickerOption = { id: number; name: string };

type Item<T> = { kind: "none" } | { kind: "record"; record: T };

type Props<T extends PickerOption> = Partial<ControlProps> & {
  labelId?: string;
  value: T | null;
  onChange: (value: T | null) => void;
  onBlur?: () => void;
  /** Reads up to 20 records whose name contains the text. */
  fetchOptions: (q: string) => Promise<T[]>;
  queryKey: readonly unknown[];
  /** The choice that leaves the field empty, such as "No organization". */
  noneLabel: string;
  /** A second line under each record, such as a contact's organization. */
  describe?: (record: T) => string | null | undefined;
};

/** The text in the picker's box, which shows the chosen record's name again whenever it changes. */
function useInputText(value: PickerOption | null) {
  const name = value?.name ?? "";
  const [text, setText] = useState(name);
  const [shown, setShown] = useState({ id: value?.id, name });
  if (shown.id !== value?.id || shown.name !== name) {
    setShown({ id: value?.id, name });
    setText(name);
  }
  return [text, setText] as const;
}

/**
 * A searchable picker that follows the WAI-ARIA combobox pattern, through Downshift.
 * Its first choice clears it.
 */
export function RecordPicker<T extends PickerOption>({
  id,
  labelId,
  value,
  onChange,
  onBlur,
  fetchOptions,
  queryKey,
  noneLabel,
  describe,
  ...control
}: Props<T>) {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useInputText(value);

  const q = inputValue.trim() === (value?.name ?? "").trim() ? "" : inputValue.trim();
  const [open, setOpen] = useState(false);
  const { data: options = [] } = useQuery({
    queryKey: [...queryKey, q],
    queryFn: () => fetchOptions(q),
    enabled: open,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

  const items: Item<T>[] = [{ kind: "none" }, ...options.map((record) => ({ kind: "record" as const, record }))];
  const selectedItem: Item<T> = value ? { kind: "record", record: value } : { kind: "none" };

  const { isOpen, getMenuProps, getInputProps, getItemProps, getToggleButtonProps, highlightedIndex } = useCombobox<
    Item<T>
  >({
    items,
    inputId: id,
    labelId,
    menuId: id ? `${id}-menu` : undefined,
    toggleButtonId: id ? `${id}-toggle` : undefined,
    selectedItem,
    inputValue,
    itemToString: (item) => (item && item.kind === "record" ? item.record.name : ""),
    itemToKey: (item) => (item && item.kind === "record" ? item.record.id : "none"),
    onInputValueChange: ({ inputValue: next }) => setInputValue(next ?? ""),
    onSelectedItemChange: ({ selectedItem: next }) => {
      onChange(next && next.kind === "record" ? next.record : null);
    },
    onIsOpenChange: ({ isOpen: next }) => {
      setOpen(Boolean(next));
      if (!next) setInputValue(value?.name ?? "");
    },
  });

  return (
    <div className={styles.wrap}>
      <div className={styles.control}>
        <input
          className={styles.input}
          placeholder={noneLabel}
          {...getInputProps({
            onBlur,
            // Set the text in the keystroke's own handler: Downshift reports it after
            // the render, and in between React put the old text back, so a fast
            // second key landed on it and the first was lost.
            onChange: (event) => setInputValue(event.currentTarget.value),
            "aria-describedby": control["aria-describedby"],
            "aria-invalid": control["aria-invalid"],
            "aria-required": control["aria-required"],
          })}
        />
        <button type="button" className={styles.toggle} aria-label={t("picker.showAll")} {...getToggleButtonProps()}>
          <ChevronDown aria-hidden="true" />
        </button>
      </div>
      <ul className={[styles.menu, isOpen ? styles.open : ""].join(" ")} {...getMenuProps()}>
        {isOpen
          ? items.map((item, index) => {
              return (
                <li
                  key={item.kind === "record" ? item.record.id : "none"}
                  className={[
                    styles.item,
                    highlightedIndex === index ? styles.highlighted : "",
                    item.kind === "none" ? styles.none : "",
                  ].join(" ")}
                  {...getItemProps({ item, index })}
                >
                  <ItemText item={item} noneLabel={noneLabel} describe={describe} />
                </li>
              );
            })
          : null}
        {isOpen && options.length === 0 && q ? <li className={styles.empty}>{t("picker.noResults")}</li> : null}
      </ul>
    </div>
  );
}

type ItemTextProps<T extends PickerOption> = Pick<Props<T>, "noneLabel" | "describe"> & { item: Item<T> };

/** A choice's text: the record's name with its second line, or the choice that leaves the field empty. */
function ItemText<T extends PickerOption>({ item, noneLabel, describe }: ItemTextProps<T>) {
  if (item.kind === "none") return noneLabel;
  const second = describe?.(item.record);
  return (
    <>
      <span translate="no">{item.record.name}</span>
      {second ? (
        <span className={styles.second} translate="no">
          {second}
        </span>
      ) : null}
    </>
  );
}
