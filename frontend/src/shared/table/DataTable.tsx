import { createColumnHelper, FlexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import styles from "./DataTable.module.css";

/** Sorting and paging are done by the server, so the table only draws the rows. */
const features = tableFeatures({});

export type Direction = "asc" | "desc";

export type TableColumn<T> = {
  /** The column's id, which is also its sort key when it can be sorted. */
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  /** Figures are right-aligned. */
  align?: "start" | "end";
  width?: string;
  /** Keeps the cell on one line, for phone numbers and figures. */
  nowrap?: boolean;
};

type Props<T extends { id: number }> = {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  sort: string;
  dir: Direction;
  onSort: (sort: string, dir: Direction) => void;
  /** Opens the record when its row is clicked. */
  onOpen: (row: T) => void;
  /** The Edit and Delete buttons at the end of each row. */
  actions?: (row: T) => ReactNode;
  busy?: boolean;
};

/** How a column header says it is sorted, for screen readers. */
function ariaSort(sorted: Direction | null, sortable = false) {
  if (sorted) return sorted === "asc" ? "ascending" : "descending";
  return sortable ? "none" : undefined;
}

/** The arrow beside a sortable header: up, down, or both when the column isn't the sorted one. */
function SortArrow({ sorted }: { sorted: Direction | null }) {
  return (
    <span aria-hidden="true" className={[styles.arrow, sorted ? styles.arrowOn : ""].join(" ")}>
      {sorted === "asc" ? <ArrowUp /> : sorted === "desc" ? <ArrowDown /> : <ArrowUpDown />}
    </span>
  );
}

export function DataTable<T extends { id: number }>({
  caption,
  columns,
  rows,
  sort,
  dir,
  onSort,
  onOpen,
  actions,
  busy = false,
}: Props<T>) {
  const { t } = useTranslation();
  const helper = useMemo(() => createColumnHelper<typeof features, T>(), []);
  const defs = useMemo(
    () => [
      ...columns.map((column) =>
        helper.display({
          id: column.id,
          header: () => column.header,
          cell: (info) => column.cell(info.row.original),
        }),
      ),
      ...(actions
        ? [
            helper.display({
              id: "__actions",
              header: () => <span className="visually-hidden">{t("table.actions")}</span>,
              cell: (info) => actions(info.row.original),
            }),
          ]
        : []),
    ],
    [columns, actions, helper, t],
  );
  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns]);

  const table = useTable({ features, columns: defs, data: rows, getRowId: (row) => String(row.id) });

  return (
    <div className={styles.wrap} aria-busy={busy || undefined}>
      <table className={styles.table}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = byId.get(header.column.id);
                const sorted = column && sort === column.id ? dir : null;
                return (
                  <th
                    key={header.id}
                    scope="col"
                    className={[
                      styles.th,
                      column?.align === "end" ? styles.end : "",
                      column ? "" : styles.actionsCell,
                    ].join(" ")}
                    style={column?.width ? { width: column.width } : undefined}
                    aria-sort={ariaSort(sorted, column?.sortable)}
                  >
                    {column?.sortable ? (
                      <button
                        type="button"
                        className={styles.sort}
                        onClick={() => onSort(column.id, sorted === "asc" ? "desc" : "asc")}
                      >
                        <FlexRender header={header} />
                        <SortArrow sorted={sorted} />
                      </button>
                    ) : (
                      <FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className={styles.row}
              onClick={(event) => {
                // Links and buttons in the row do their own thing.
                if ((event.target as HTMLElement).closest("a, button, input, [role='checkbox']")) return;
                onOpen(row.original);
              }}
            >
              {row.getAllCells().map((cell) => {
                const column = byId.get(cell.column.id);
                return (
                  <td
                    key={cell.id}
                    className={[
                      styles.td,
                      column?.align === "end" ? styles.end : "",
                      column?.nowrap ? styles.nowrap : "",
                      column ? "" : styles.actionsCell,
                    ].join(" ")}
                  >
                    <FlexRender cell={cell} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
