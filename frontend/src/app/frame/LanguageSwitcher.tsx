import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, setLanguage, useLanguage, type Lang } from "@/shared/i18n";
import { ToggleGroup } from "@/shared/ui/ToggleGroup";
import styles from "./LanguageSwitcher.module.css";

type Props = {
  shrunk?: boolean;
  /** `menu` for the Midnight side menu, `page` for the page background under the sign-in panel. */
  surface?: "menu" | "page";
};

/** EN and ES side by side. Each option's name is in its own language. */
export function LanguageSwitcher({ shrunk = false, surface = "menu" }: Props) {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <div className={[styles.switcher, styles[surface], shrunk ? styles.shrunk : ""].join(" ")}>
      {shrunk ? null : <Globe aria-hidden="true" className={styles.globe} />}
      <ToggleGroup<Lang>
        tone={surface === "menu" ? "dark" : "light"}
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
