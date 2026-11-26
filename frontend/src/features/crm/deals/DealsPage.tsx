import { Handshake, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import type { TableColumn } from "@/shared/table/DataTable";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import {
  CloseDate,
  ConfirmDelete,
  Money,
  Percent,
  RecordLink,
  RecordTable,
  RefLink,
  StageBadge,
  useCounts,
  useListState,
  type DeleteRequest,
} from "@/features/crm/common";
import { DealFormDialog } from "./DealForm";
import { useDealList, type DealListItem } from "./queries";

export function DealsPage() {
  const { t } = useTranslation("deals");
  const navigate = useNavigate();
  const list = useListState("close_date");
  const query = useDealList(list.params);
  const counts = useCounts();
  const [form, setForm] = useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(t("title"));
  usePageReady(query.isSuccess);

  const columns = useMemo<TableColumn<DealListItem>[]>(
    () => [
      {
        id: "name",
        header: t("columns.name"),
        sortable: true,
        cell: (row) => (
          <RecordLink kind="deal" id={row.id}>
            {row.name}
          </RecordLink>
        ),
      },
      {
        id: "organization",
        header: t("columns.organization"),
        sortable: true,
        cell: (row) => <RefLink kind="organization" value={row.organization} />,
      },
      {
        id: "contact",
        header: t("columns.contact"),
        sortable: true,
        cell: (row) => <RefLink kind="contact" value={row.contact} />,
      },
      { id: "stage", header: t("columns.stage"), sortable: true, cell: (row) => <StageBadge stage={row.stage} /> },
      {
        id: "value",
        header: t("columns.value"),
        sortable: true,
        align: "end",
        nowrap: true,
        cell: (row) => <Money value={row.value} />,
      },
      {
        id: "probability",
        header: t("columns.probability"),
        sortable: true,
        align: "end",
        width: "120px",
        cell: (row) => <Percent value={row.probability} />,
      },
      {
        id: "close_date",
        header: t("columns.closeDate"),
        sortable: true,
        width: "190px",
        cell: (row) => <CloseDate date={row.close_date} late={row.late} />,
      },
    ],
    [t],
  );

  const newButton = (
    <Button variant="primary" icon={<Plus />} onClick={() => setForm({ id: null })}>
      {t("new")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        context={
          counts.data
            ? t("context", { count: counts.data.deals, open: t("openCount", { count: counts.data.open_deals }) })
            : " "
        }
        actions={newButton}
      />
      <RecordTable
        caption={t("title")}
        searchLabel={t("search")}
        list={list}
        data={query.data}
        busy={query.isPlaceholderData}
        columns={columns}
        onOpen={(row) => navigate(`/deals/${row.id}`)}
        onEdit={(row) => setForm({ id: row.id })}
        onDelete={(row) => setDeleting({ kind: "deal", id: row.id, name: row.name })}
        emptyIcon={<Handshake />}
        emptyTitle={t("empty")}
        emptyText={t("emptyText")}
        emptyAction={newButton}
      />
      {form ? <DealFormDialog id={form.id} onClose={() => setForm(null)} /> : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
