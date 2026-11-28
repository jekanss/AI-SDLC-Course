import {
  Briefcase,
  Building2,
  Check,
  Kanban,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { IconButton } from "@/shared/ui/IconButton";
import { Tooltip } from "@/shared/ui/Tooltip";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitch } from "./ThemeSwitch";
import { useCounts, type Counts } from "@/features/crm/common";
import styles from "./SideMenu.module.css";

type Item = {
  to: string;
  label: string;
  icon: ReactNode;
  count?: number;
  countText?: string;
  end?: boolean;
};

function MenuItem({ item, shrunk }: { item: Item; shrunk: boolean }) {
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => [styles.item, isActive ? styles.active : ""].join(" ")}
    >
      <span className={styles.icon} aria-hidden="true">
        {item.icon}
      </span>
      {!shrunk && item.countText ? (
        <>
          {/* Read out as one phrase, "Pipeline, 44 open deals"; the visible words are hidden from screen readers. */}
          <span className="visually-hidden">{`${item.label}, ${item.countText}`}</span>
          <span className={styles.label} aria-hidden="true">
            {item.label}
          </span>
        </>
      ) : (
        <span className={shrunk ? "visually-hidden" : styles.label}>{item.label}</span>
      )}
      {!shrunk && item.count !== undefined ? (
        <span className={styles.count} aria-hidden="true">
          {item.count}
        </span>
      ) : null}
    </NavLink>
  );
  return (
    <li>
      {shrunk ? (
        <Tooltip content={item.label} side="right">
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </li>
  );
}

function Group({ name, items, shrunk }: { name: string; items: Item[]; shrunk: boolean }) {
  const id = `menu-group${useId().replace(/:/g, "")}`;
  return (
    <div className={styles.group}>
      {shrunk ? null : (
        <p className={styles.groupName} id={id}>
          {name}
        </p>
      )}
      <ul className={styles.list} aria-labelledby={shrunk ? undefined : id} aria-label={shrunk ? name : undefined}>
        {items.map((item) => (
          <MenuItem key={item.to} item={item} shrunk={shrunk} />
        ))}
      </ul>
    </div>
  );
}

type Props = { shrunk: boolean; onToggle: () => void };

/**
 * The side menu, Midnight in both modes: the wordmark, the five sections in two
 * groups with their counts, the language switcher, the dark mode switch and the
 * button that shrinks it to icons.
 */
export function SideMenu({ shrunk, onToggle }: Props) {
  const { t } = useTranslation();
  const { data: counts } = useCounts();
  const count = (key: keyof Counts) => counts?.[key];
  const records = (key: keyof Counts) =>
    counts ? t(key === "open_deals" ? "menu.openDeals" : "menu.records", { count: counts[key] }) : undefined;

  const sales: Item[] = [
    { to: "/", label: t("menu.dashboard"), icon: <LayoutDashboard />, end: true },
    {
      to: "/pipeline",
      label: t("menu.pipeline"),
      icon: <Kanban />,
      count: count("open_deals"),
      countText: records("open_deals"),
    },
  ];
  const recordItems: Item[] = [
    {
      to: "/organizations",
      label: t("menu.organizations"),
      icon: <Building2 />,
      count: count("organizations"),
      countText: records("organizations"),
    },
    {
      to: "/contacts",
      label: t("menu.contacts"),
      icon: <Users />,
      count: count("contacts"),
      countText: records("contacts"),
    },
    { to: "/deals", label: t("menu.deals"), icon: <Briefcase />, count: count("deals"), countText: records("deals") },
  ];

  return (
    <div className={[styles.side, shrunk ? styles.shrunk : ""].join(" ")} data-surface="dark">
      <div className={styles.brand}>
        <span className={styles.mark} aria-hidden="true">
          <Check />
        </span>
        {shrunk ? (
          <span className="visually-hidden">{t("app.name")}</span>
        ) : (
          <span className={styles.wordmark}>{t("app.name")}</span>
        )}
      </div>
      {shrunk ? null : <p className={styles.tagline}>{t("app.tagline")}</p>}
      <nav aria-label={t("menu.label")} className={styles.nav}>
        <Group name={t("menu.sales")} items={sales} shrunk={shrunk} />
        <Group name={t("menu.records")} items={recordItems} shrunk={shrunk} />
      </nav>
      <div className={styles.foot}>
        <LanguageSwitcher shrunk={shrunk} />
        <ThemeSwitch />
        <IconButton
          tone="dark"
          size="small"
          label={shrunk ? t("menu.expand") : t("menu.shrink")}
          icon={shrunk ? <PanelLeftOpen /> : <PanelLeftClose />}
          onClick={onToggle}
          aria-expanded={!shrunk}
        />
      </div>
    </div>
  );
}
