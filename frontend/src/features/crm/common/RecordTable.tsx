import { Pencil, SearchX, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useUrlState } from "@/shared/lib/useUrlState";
import { DataTable, type Direction, type TableColumn } from "@/shared/table/DataTable";
import { EmptyState } from "@/shared/table/EmptyState";
import { Pagination } from "@/shared/table/Pagination";
import { SearchBox } from "@/shared/table/SearchBox";
import { Button } from "@/shared/ui/Button";
import { IconButton } from "@/shared/ui/IconButton";
import { Panel } from "@/shared/ui/Panel";
import styles from "./RecordTable.module.css";

/** A table's search, sort, page and filter, kept in the URL. */
export function useListState<Extra extends Record<string, string> = Record<never, string>>(
  defaultSort: string,
  extra?: Extra,
) {
  const [state, set] = useUrlState({ q: "", sort: defaultSort, dir: "asc", page: "1", ...(extra ?? {}) } as {
    q: string;
    sort: string;
    dir: string;
    page: string;
  } & Extra);
  const page = Math.max(1, Number.parseInt(state.page, 10) || 1);
  const dir: Direction = state.dir === "desc" ? "desc" : "asc";
  return {
    state,
    params: { q: state.q, sort: state.sort, dir, page },
    // A new search, sort or filter goes back to page 1.
    search: (q: string) => set({ q, page: "1" } as Partial<typeof state>),
    sortBy: (sort: string, next: Direction) => set({ sort, dir: next, page: "1" } as Partial<typeof state>),
    goTo: (next: number) => set({ page: String(next) } as Partial<typeof state>),
    set,
  };
}

type Page<T> = { items: T[]; total: number; page: number; page_size: number };

type Props<T extends { id: number; name: string }> = {
  caption: string;
  searchLabel: string;
  list: ReturnType<typeof useListState>;
  data: Page<T> | undefined;
  busy: boolean;
  columns: TableColumn<T>[];
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Shown between the search box and the table, such as the status filter. */
  toolbar?: ReactNode;
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyText: string;
  emptyAction: ReactNode;
  /** True when a filter, not only the search, leaves the table empty. */
  filtered?: boolean;
};

/** The search box, the table, its pages, and the two empty states. */
export function RecordTable<T extends { id: number; name: string }>({
  caption,
  searchLabel,
  list,
  data,
  busy,
  columns,
  onOpen,
  onEdit,
  onDelete,
  toolbar,
  emptyIcon,
  emptyTitle,
  emptyText,
  emptyAction,
  filtered = false,
}: Props<T>) {
  const { t } = useTranslation();
  const { q } = list.params;
  const empty = data !== undefined && data.total === 0;

  return (
    <Panel padded={false} className={styles.panel}>
      <div className={styles.toolbar}>
        <SearchBox value={q} onSearch={list.search} label={searchLabel} />
        {toolbar}
      </div>
      {empty ? (
        q || filtered ? (
          <EmptyState
            icon={<SearchX />}
            title={q ? t("table.nothingMatches", { q }) : emptyTitle}
            text={q ? t("table.nothingMatchesText") : undefined}
            action={
              q ? (
                <Button variant="secondary" onClick={() => list.search("")}>
                  {t("table.clearSearch")}
                </Button>
              ) : null
            }
          />
        ) : (
          <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} action={emptyAction} />
        )
      ) : data ? (
        <>
          <DataTable
            caption={caption}
            columns={columns}
            rows={data.items}
            sort={list.params.sort}
            dir={list.params.dir}
            onSort={list.sortBy}
            onOpen={onOpen}
            busy={busy}
            actions={(row) => (
              <span className={styles.actions}>
                <IconButton
                  size="small"
                  label={t("actions.editRecord", { name: row.name })}
                  icon={<Pencil />}
                  onClick={() => onEdit(row)}
                />
                <IconButton
                  size="small"
                  label={t("actions.deleteRecord", { name: row.name })}
                  icon={<Trash2 />}
                  onClick={() => onDelete(row)}
                />
              </span>
            )}
          />
          <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPage={list.goTo} />
        </>
      ) : (
        <p className={styles.loading} role="status">
          {t("loading")}
        </p>
      )}
    </Panel>
  );
}
