import { Plus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useFormat } from "@/shared/lib/format";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import type { TableColumn } from "@/shared/table/DataTable";
import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ToggleGroup } from "@/shared/ui/ToggleGroup";
import {
  ConfirmDelete,
  Data,
  RecordLink,
  RecordTable,
  RefLink,
  STATUSES,
  StatusBadge,
  useCounts,
  useListState,
  type DeleteRequest,
  type Status,
} from "@/features/crm/common";
import { ContactFormDialog } from "./ContactForm";
import { useContactList, type ContactListItem } from "./queries";
import styles from "./ContactsPage.module.css";

type Filter = "all" | Status;
const FILTERS: Filter[] = ["all", ...STATUSES];

export function ContactsPage() {
  const { t } = useTranslation("contacts");
  const format = useFormat();
  const navigate = useNavigate();
  const list = useListState("name", { status: "all" });
  const filter: Filter = FILTERS.includes(list.state.status as Filter) ? (list.state.status as Filter) : "all";
  const query = useContactList({ ...list.params, status: filter === "all" ? "" : filter });
  const counts = useCounts();
  const [form, setForm] = useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(t("title"));
  usePageReady(query.isSuccess);

  const columns = useMemo<TableColumn<ContactListItem>[]>(
    () => [
      {
        id: "name",
        header: t("columns.name"),
        sortable: true,
        cell: (row) => (
          <RecordLink kind="contact" id={row.id}>
            {row.name}
          </RecordLink>
        ),
      },
      { id: "job_title", header: t("columns.jobTitle"), sortable: true, cell: (row) => <Data>{row.job_title}</Data> },
      {
        id: "organization",
        header: t("columns.organization"),
        sortable: true,
        cell: (row) => <RefLink kind="organization" value={row.organization} />,
      },
      { id: "email", header: t("columns.email"), sortable: true, cell: (row) => <Data>{row.email}</Data> },
      {
        id: "phone",
        header: t("columns.phone"),
        sortable: true,
        nowrap: true,
        cell: (row) => <Data>{row.phone}</Data>,
      },
      {
        id: "status",
        header: t("columns.status"),
        sortable: true,
        width: "130px",
        cell: (row) => <StatusBadge status={row.status} />,
      },
    ],
    [t],
  );

  const statusCounts = query.data?.status_counts;
  const newButton = (
    <Button variant="primary" icon={<Plus />} onClick={() => setForm({ id: null })}>
      {t("new")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        context={counts.data ? t("count", { count: counts.data.contacts }) : " "}
        actions={newButton}
      />
      <RecordTable
        caption={t("title")}
        searchLabel={t("search")}
        list={list}
        data={query.data}
        busy={query.isPlaceholderData}
        columns={columns}
        onOpen={(row) => navigate(`/contacts/${row.id}`)}
        onEdit={(row) => setForm({ id: row.id })}
        onDelete={(row) => setDeleting({ kind: "contact", id: row.id, name: row.name })}
        filtered={filter !== "all"}
        toolbar={
          <ToggleGroup<Filter>
            label={t("filter")}
            value={filter}
            onValueChange={(next) => list.set({ status: next, page: "1" })}
            size="small"
            options={FILTERS.map((value) => {
              const name = value === "all" ? t("all") : t(`common:statuses.${value}`);
              const count = statusCounts ? statusCounts[value] : null;
              return {
                value,
                label: (
                  <>
                    {name}
                    {count !== null ? <span className={styles.count}>{format.number(count)}</span> : null}
                  </>
                ),
                ariaLabel: count !== null ? t("filterOption", { name, count }) : name,
              };
            })}
          />
        }
        emptyIcon={<Users />}
        emptyTitle={filter === "all" ? t("empty") : t("emptyStatus", { status: t(`common:statuses.${filter}`) })}
        emptyText={t("emptyText")}
        emptyAction={newButton}
      />
      {form ? <ContactFormDialog id={form.id} onClose={() => setForm(null)} /> : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
