import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, setLanguage, useLanguage, type Lang } from "@/shared/i18n";
import { ToggleGroup } from "@/shared/ui/ToggleGroup";
import styles from "./LanguageSwitcher.module.css";

/** EN and ES side by side. Each option's name is in its own language. */
export function LanguageSwitcher({ shrunk = false }: { shrunk?: boolean }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <div className={[styles.switcher, shrunk ? styles.shrunk : ""].join(" ")}>
      {shrunk ? null : <Globe aria-hidden="true" className={styles.globe} />}
      <ToggleGroup<Lang>
        tone="dark"
        size="small"
        label={t("language.label")}
        value={lang}
        onValueChange={(next) => void setLanguage(next)}
        className={shrunk ? styles.stacked : undefined}
        options={LANGUAGES.map((code) => ({
          value: code,
          label: code.toUpperCase(),
          ariaLabel: t(`language.${code}`),
          lang: code,
        }))}
      />
    </div>
  );
}
