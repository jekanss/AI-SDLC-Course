import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { errorText } from "@/shared/lib/forms";
import { useFormat } from "@/shared/lib/format";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { STAGES, type Stage } from "@/features/crm/common";
import { DealFormDialog } from "@/features/crm/deals";
import { Board } from "./Board";
import { usePipeline } from "./queries";
import styles from "./PipelinePage.module.css";

export function PipelinePage() {
  const { t } = useTranslation("pipeline");
  const format = useFormat();
  const query = usePipeline();
  const [form, setForm] = useState<{ stage?: Stage } | null>(null);
  useDocumentTitle(t("title"));
  usePageReady(query.isSuccess);

  // `/pipeline?stage=proposal`, from the dashboard, brings that column into view.
  const [params] = useSearchParams();
  const stage = params.get("stage");
  useEffect(() => {
    if (!query.isSuccess || !stage || !(STAGES as readonly string[]).includes(stage)) return;
    document.querySelector(`section[data-stage="${stage}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [query.isSuccess, stage]);

  const totals = query.data?.totals;
  const figures = totals ? (
    <dl className={styles.figures}>
      <div>
        <dt>{t("figures.openValue")}</dt>
        <dd className="num">{format.money(totals.open_value)}</dd>
      </div>
      <div>
        <dt>{t("figures.expected")}</dt>
        <dd className="num">{format.money(totals.expected_revenue)}</dd>
      </div>
      <div>
        <dt>{t("figures.openDeals")}</dt>
        <dd className="num">{format.number(totals.open_deals)}</dd>
      </div>
    </dl>
  ) : null;

  return (
    <div className={styles.page}>
      <PageHeader
        title={t("title")}
        context={t("context")}
        figures={figures}
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setForm({})}>
            {t("newDeal")}
          </Button>
        }
      />
      {query.data ? (
        <Board board={query.data} onAdd={(stage) => setForm({ stage })} />
      ) : query.isError ? (
        <p role="alert">{errorText(t, query.error)}</p>
      ) : (
        <p role="status" className={styles.loading}>
          {t("common:loading")}
        </p>
      )}
      {form ? <DealFormDialog defaults={form} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
