import { Building2, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useFormat } from "@/shared/lib/format";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import type { TableColumn } from "@/shared/table/DataTable";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import {
  ConfirmDelete,
  Data,
  RecordLink,
  RecordTable,
  useCounts,
  useListState,
  type DeleteRequest,
} from "@/features/crm/common";
import { OrganizationFormDialog } from "./OrganizationForm";
import { useOrganizationList, type OrganizationListItem } from "./queries";

export function OrganizationsPage() {
  const { t } = useTranslation("organizations");
  const format = useFormat();
  const navigate = useNavigate();
  const list = useListState("name");
  const query = useOrganizationList(list.params);
  const counts = useCounts();
  const [form, setForm] = useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(t("title"));
  usePageReady(query.isSuccess);

  const columns = useMemo<TableColumn<OrganizationListItem>[]>(
    () => [
      {
        id: "name",
        header: t("columns.name"),
        sortable: true,
        cell: (row) => (
          <RecordLink kind="organization" id={row.id}>
            {row.name}
          </RecordLink>
        ),
      },
      { id: "industry", header: t("columns.industry"), sortable: true, cell: (row) => <Data>{row.industry}</Data> },
      { id: "website", header: t("columns.website"), sortable: true, cell: (row) => <Data>{row.website}</Data> },
      {
        id: "contacts",
        header: t("columns.contacts"),
        sortable: true,
        align: "end",
        width: "120px",
        cell: (row) => <span className="num">{format.number(row.contacts)}</span>,
      },
      {
        id: "deals",
        header: t("columns.deals"),
        sortable: true,
        align: "end",
        width: "120px",
        cell: (row) => <span className="num">{format.number(row.deals)}</span>,
      },
    ],
    [t, format],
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
        context={counts.data ? t("count", { count: counts.data.organizations }) : " "}
        actions={newButton}
      />
      <RecordTable
        caption={t("title")}
        searchLabel={t("search")}
        list={list}
        data={query.data}
        busy={query.isPlaceholderData}
        columns={columns}
        onOpen={(row) => navigate(`/organizations/${row.id}`)}
        onEdit={(row) => setForm({ id: row.id })}
        onDelete={(row) => setDeleting({ kind: "organization", id: row.id, name: row.name })}
        emptyIcon={<Building2 />}
        emptyTitle={t("empty")}
        emptyText={t("emptyText")}
        emptyAction={newButton}
      />
      {form ? (
        <OrganizationFormDialog id={form.id} onClose={() => setForm(null)} />
      ) : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
