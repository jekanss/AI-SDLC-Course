import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/lib/format";
import { Button } from "@/shared/ui/Button";
import styles from "./Pagination.module.css";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
};

/** "1–25 of 148", the page number, and Previous and Next. */
export function Pagination({ page, pageSize, total, onPage }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className={styles.footer} role="group" aria-label={t("table.pages")}>
      <p className={styles.range} aria-live="polite">
        {t("table.range", { from: format.number(from), to: format.number(to), total: format.number(total) })}
      </p>
      <div className={styles.controls}>
        <span className={styles.page}>{t("table.page", { page, pages })}</span>
        <Button size="small" icon={<ChevronLeft />} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("table.previous")}
        </Button>
        <Button size="small" disabled={page >= pages} onClick={() => onPage(page + 1)} className={styles.next}>
          {t("table.next")}
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
