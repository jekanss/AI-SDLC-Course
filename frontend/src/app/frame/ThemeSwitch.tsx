import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { setTheme, useTheme } from "@/shared/theme";
import { IconButton } from "@/shared/ui/IconButton";

/** The dark mode switch: a moon in light mode, a sun in dark mode, pressed while dark mode is on. */
export function ThemeSwitch() {
  const { t } = useTranslation();
  const dark = useTheme() === "dark";
  return (
    <IconButton
      tone="dark"
      size="small"
      label={t("theme.dark")}
      icon={dark ? <Sun data-icon="sun" /> : <Moon data-icon="moon" />}
      aria-pressed={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
    />
  );
}
