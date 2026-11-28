import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import styles from "./SearchBox.module.css";

export const SEARCH_DELAY_MS = 250;

type Props = {
  value: string;
  /** Called 250 ms after typing stops. */
  onSearch: (q: string) => void;
  label: string;
};

/** One search box, which searches 250 ms after the user stops typing. */
export function SearchBox({ value, onSearch, label }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(onSearch);
  useEffect(() => {
    latest.current = onSearch;
  }, [onSearch]);

  // A change from outside, such as the Back button or Clear search.
  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: string) => {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (next.trim() !== value.trim()) latest.current(next.trim());
    }, SEARCH_DELAY_MS);
  };

  return (
    <div className={styles.box}>
      <Search aria-hidden="true" className={styles.icon} />
      <input
        type="search"
        className={styles.input}
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            clearTimeout(timer.current);
            if (text.trim() !== value.trim()) onSearch(text.trim());
          }
        }}
      />
      {text ? (
        <button
          type="button"
          className={styles.clear}
          aria-label={t("table.clearSearch")}
          onClick={() => {
            clearTimeout(timer.current);
            setText("");
            if (value) onSearch("");
          }}
        >
          <X aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
