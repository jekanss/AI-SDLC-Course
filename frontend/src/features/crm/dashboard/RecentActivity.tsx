import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/shared/ui/Panel";
import { TimelineEntries } from "@/features/crm/activities";
import type { Dashboard } from "./queries";
import styles from "./DashboardPage.module.css";

/** The 10 newest timeline entries across contacts and deals, drawn like a record's timeline. */
export function RecentActivity({ data }: { data: Dashboard }) {
  const { t } = useTranslation("dashboard");
  const titleId = `recent${useId().replace(/:/g, "")}`;
  return (
    <Panel title={t("recent.title")} titleId={titleId} subtitle={t("recent.sub")}>
      {data.recent.length === 0 ? (
        <p className={styles.empty}>{t("recent.empty")}</p>
      ) : (
        <TimelineEntries entries={data.recent} today={data.today} owner={null} labelledBy={titleId} />
      )}
    </Panel>
  );
}
