import { useTranslation } from "react-i18next";
import { CloseDate, Money, RecordLink } from "./cells";
import { StageBadge } from "./badges";
import type { Stage } from "./stages";
import styles from "./DealsTable.module.css";

type DealRow = { id: number; name: string; stage: Stage; value: number; close_date: string; late: boolean };

/** A record page's deals: name, stage, value and close date. */
export function DealsTable({ deals, caption }: { deals: DealRow[]; caption: string }) {
  const { t } = useTranslation("crm");
  return (
    <table className={styles.table}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{t("dealColumns.name")}</th>
          <th scope="col">{t("dealColumns.stage")}</th>
          <th scope="col" className={styles.end}>
            {t("dealColumns.value")}
          </th>
          <th scope="col">{t("dealColumns.closeDate")}</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((deal) => (
          <tr key={deal.id}>
            <td>
              <RecordLink kind="deal" id={deal.id}>
                {deal.name}
              </RecordLink>
            </td>
            <td>
              <StageBadge stage={deal.stage} />
            </td>
            <td className={styles.end}>
              <Money value={deal.value} />
            </td>
            <td>
              <CloseDate date={deal.close_date} late={deal.late} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The small tables on record pages share these styles. */
export { styles as miniTableStyles };
