import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/lib/forms";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { DealFormDialog } from "@/features/crm/deals";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardTiles } from "./DashboardTiles";
import { FollowUpsPanel } from "./FollowUps";
import { FunnelPanel } from "./FunnelPanel";
import { OpenPipelinePanel } from "./OpenPipelinePanel";
import { useDashboard } from "./queries";
import { RecentActivity } from "./RecentActivity";
import { RevenuePanel } from "./RevenuePanel";
import { WonLostPanel } from "./WonLostPanel";
import styles from "./DashboardPage.module.css";

/** The first screen: the day's summary, four tiles, the charts, the follow-ups and the recent activity. */
export function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const query = useDashboard();
  const [newDeal, setNewDeal] = useState(false);
  useDocumentTitle(t("title"));
  usePageReady(query.isSuccess);
  const data = query.data;

  return (
    <>
      <DashboardHeader data={data} onNewDeal={() => setNewDeal(true)} />
      {data ? (
        <>
          <DashboardTiles data={data} />
          <div className={`${styles.row} ${styles.wide}`}>
            <RevenuePanel data={data} />
            <FunnelPanel data={data} />
          </div>
          <div className={styles.row}>
            <WonLostPanel data={data} />
            <OpenPipelinePanel data={data} />
          </div>
          <div className={styles.row}>
            <FollowUpsPanel data={data} />
            <RecentActivity data={data} />
          </div>
        </>
      ) : query.isError ? (
        <p role="alert">{errorText(t, query.error)}</p>
      ) : (
        <p role="status" className={styles.loading}>
          {t("common:loading")}
        </p>
      )}
      {newDeal ? <DealFormDialog defaults={{}} onClose={() => setNewDeal(false)} /> : null}
    </>
  );
}
