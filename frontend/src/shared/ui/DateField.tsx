import * as Popover from "@radix-ui/react-popover";
import { CalendarDays } from "lucide-react";
import { forwardRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { enUS, es } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { useTranslation } from "react-i18next";
import { useLanguage, type Lang } from "@/shared/i18n";
import { formatTypedDate, parseIsoDate, parseTypedDate, toIsoDate } from "@/shared/lib/dates";
import type { ControlProps } from "./Field";
import { IconButton } from "./IconButton";
import styles from "./DateField.module.css";

const LOCALES = { en: enUS, es };

type Props = Partial<ControlProps> & {
  /** `YYYY-MM-DD`, empty, or the text typed when it isn't a date yet. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** The field's name, for the calendar button: "Choose a date for Close date". */
  fieldLabel: string;
  disabled?: boolean;
};

const isIso = (text: string) => parseIsoDate(text) !== null;

/** The value a typed text stands for: its date as `YYYY-MM-DD`, or the text itself when it isn't a date. */
function typedValue(text: string, lang: Lang): string {
  const trimmed = text.trim();
  return trimmed === "" ? "" : (parseTypedDate(trimmed, lang) ?? trimmed);
}

/**
 * A date typed in the app's language, with a calendar button that opens
 * react-day-picker in that language too (decision 6).
 */
export const DateField = forwardRef<HTMLInputElement, Props>(function DateField(
  { value, onChange, onBlur, fieldLabel, disabled, ...control },
  ref,
) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const shown = (v: string) => (isIso(v) ? formatTypedDate(v, lang) : v);
  const [text, setText] = useState(() => shown(value));
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState({ value, lang });

  if (seen.value !== value || seen.lang !== lang) {
    setSeen({ value, lang });
    // Follow the value when it changes from outside, such as a reset of the form.
    if (seen.value !== value && typedValue(text, lang) !== value) setText(shown(value));
    // Write the date the new language's way when the language changes.
    if (seen.lang !== lang && isIso(value)) setText(formatTypedDate(value, lang));
  }

  const selected = parseIsoDate(value) ?? undefined;

  return (
    <div className={styles.wrap}>
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className={styles.input}
        placeholder={t("date.hint")}
        value={text}
        disabled={disabled}
        onChange={(event) => {
          setText(event.target.value);
          onChange(typedValue(event.target.value, lang));
        }}
        onBlur={() => {
          if (isIso(value)) setText(formatTypedDate(value, lang));
          onBlur?.();
        }}
        {...control}
      />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <IconButton
            className={styles.button}
            label={t("date.chooseFor", { field: fieldLabel })}
            icon={<CalendarDays />}
            tooltip={false}
            disabled={disabled}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className={styles.popover} align="end" sideOffset={6}>
            <DayPicker
              className={styles.calendar}
              mode="single"
              locale={LOCALES[lang]}
              selected={selected}
              defaultMonth={selected}
              autoFocus
              onSelect={(date) => {
                if (date) {
                  const iso = toIsoDate(date);
                  onChange(iso);
                  setText(formatTypedDate(iso, lang));
                }
                setOpen(false);
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
});
