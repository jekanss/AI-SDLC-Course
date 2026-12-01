import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isApiError } from "@/shared/api/client";
import { useFormat } from "@/shared/lib/format";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { Button } from "@/shared/ui/Button";
import { NotFound } from "@/shared/ui/NotFound";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Panel } from "@/shared/ui/Panel";
import { TimelinePanel, useTimeline } from "@/features/crm/activities";
import {
  AddedBy,
  CloseDate,
  ConfirmDelete,
  Details,
  parseId,
  RefLink,
  StageBadge,
  type DeleteRequest,
} from "@/features/crm/common";
import { DealFormDialog } from "./DealForm";
import { useDeal } from "./queries";
import styles from "./DealPage.module.css";

export function DealPage() {
  const { t } = useTranslation("deals");
  const format = useFormat();
  const navigate = useNavigate();
  const id = parseId(useParams().id);
  const query = useDeal(id);
  const deal = query.data;
  const timeline = useTimeline({ kind: "deal", id: id ?? 0 }, id !== null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(id === null ? null : (deal?.name ?? (query.isError ? null : t("one"))));
  usePageReady(query.isSuccess && timeline.isSuccess);

  if (id === null || (isApiError(query.error) && query.error.status === 404)) return <NotFound />;
  if (!deal) {
    return (
      <p role="status" className={styles.loading}>
        {t("common:loading")}
      </p>
    );
  }

  const figures = [
    { label: t("fields.value"), value: format.money(deal.value) },
    { label: t("fields.probability"), value: format.percent(deal.probability) },
    { label: t("expectedRevenue"), value: format.money(deal.expected_revenue) },
  ];

  return (
    <>
      <PageHeader
        title={<span translate="no">{deal.name}</span>}
        beside={<StageBadge stage={deal.stage} />}
        context={
          <>
            {deal.organization ? <span translate="no">{deal.organization.name}</span> : t("noOrganization")}
            {" · "}
            <AddedBy record={deal} />
          </>
        }
        actions={
          <>
            <Button icon={<Pencil />} onClick={() => setEditing(true)}>
              {t("common:actions.edit")}
            </Button>
            <Button icon={<Trash2 />} onClick={() => setDeleting({ kind: "deal", id: deal.id, name: deal.name })}>
              {t("common:actions.delete")}
            </Button>
          </>
        }
      />

      <Panel title={t("details")} titleId="deal-details">
        <dl className={styles.figures}>
          {figures.map((figure) => (
            <div key={figure.label} className={styles.figure}>
              <dt className={styles.figureLabel}>{figure.label}</dt>
              <dd className={`${styles.figureValue} num`}>{figure.value}</dd>
            </div>
          ))}
        </dl>
        <Details
          items={[
            { label: t("fields.stage"), value: <StageBadge stage={deal.stage} /> },
            { label: t("fields.closeDate"), value: <CloseDate date={deal.close_date} late={deal.late} icon /> },
            { label: t("fields.organization"), value: <RefLink kind="organization" value={deal.organization} /> },
            { label: t("fields.contact"), value: <RefLink kind="contact" value={deal.contact} /> },
          ]}
        />
      </Panel>

      <TimelinePanel owner={{ kind: "deal", id: deal.id }} />

      {editing ? <DealFormDialog id={deal.id} onClose={() => setEditing(false)} /> : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate("/deals")} />
    </>
  );
}
