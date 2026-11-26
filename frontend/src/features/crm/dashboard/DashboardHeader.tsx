import { Plus } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useFormat } from "@/shared/lib/format";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { partOfDay } from "./greeting";
import { summaryParts } from "./summary";
import type { Dashboard } from "./queries";
import styles from "./DashboardHeader.module.css";

type Props = { data: Dashboard | undefined; onNewDeal: () => void };

/** The greeting, the title with today's date, the line that sums up the day, and **New deal**. */
export function DashboardHeader({ data, onNewDeal }: Props) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const now = new Date();
  const greeting = t(`greeting.${partOfDay(now.getHours(), now.getMinutes())}`);

  return (
    <PageHeader
      before={<p className={styles.greeting}>{greeting}</p>}
      title={t("title")}
      beside={data ? <time dateTime={data.today}>{format.longDate(data.today)}</time> : null}
      context={
        data ? (
          <span className={styles.summary}>
            {summaryParts(data.summary).map((part) => (
              <Trans
                key={part.key}
                t={t}
                i18nKey={part.key}
                count={part.count}
                values={{ value: format.money(data.summary.open_value) }}
                components={{ b: <b className="num" />, over: <span className={styles.overdue} /> }}
              />
            ))}
          </span>
        ) : (
          " "
        )
      }
      actions={
        <Button variant="primary" icon={<Plus />} onClick={onNewDeal}>
          {t("newDeal")}
        </Button>
      }
    />
  );
}
