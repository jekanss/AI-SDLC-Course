import { useTranslation } from "react-i18next";
import styles from "./SkipLink.module.css";

/** "Skip to content": the first Tab stop, which moves the focus to `main`. */
export function SkipLink() {
  const { t } = useTranslation();
  return (
    <a
      href="#content"
      className={styles.skip}
      onClick={(event) => {
        event.preventDefault();
        document.getElementById("content")?.focus();
      }}
    >
      {t("skip")}
    </a>
  );
}
