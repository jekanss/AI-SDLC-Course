import { Table2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import { Panel } from "@/shared/ui/Panel";
import styles from "./ChartPanel.module.css";

type Props = {
  title: string;
  subtitle?: ReactNode;
  /** Shown before the Table button, such as the won and lost chart's key. */
  legend?: ReactNode;
  chart: ReactNode;
  /** The same figures as a table, for screen readers and for reading exact amounts. */
  table: ReactNode;
  className?: string;
};

/** A dashboard panel with a chart, and a **Table** button that swaps it for a table of the same figures. */
export function ChartPanel({ title, subtitle, legend, chart, table, className }: Props) {
  const { t } = useTranslation("dashboard");
  const [asTable, setAsTable] = useState(false);
  const titleId = `chart${useId().replace(/:/g, "")}`;
  return (
    <Panel
      title={title}
      titleId={titleId}
      subtitle={subtitle}
      className={className}
      actions={
        <>
          {legend}
          <Button size="small" icon={<Table2 />} aria-pressed={asTable} onClick={() => setAsTable((on) => !on)}>
            {t("charts.table")}
          </Button>
        </>
      }
    >
      <div className={styles.body} data-view={asTable ? "table" : "chart"}>
        {asTable ? table : chart}
      </div>
    </Panel>
  );
}

type Column = { label: string; numeric?: boolean };

/** A plain table of a chart's figures, named after the chart. */
export function ChartTable({ caption, columns, rows }: { caption: string; columns: Column[]; rows: ReactNode[][] }) {
  return (
    <table className={styles.table}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.label} scope="col" className={column.numeric ? styles.numeric : undefined}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, row) => (
          <tr key={row}>
            {cells.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row">
                  {cell}
                </th>
              ) : (
                <td key={i} className={columns[i]?.numeric ? `${styles.numeric} num` : undefined}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The won and lost chart's key, or any other chart's. */
export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className={styles.legend}>
      {items.map((item) => (
        <li key={item.label}>
          <i style={{ background: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
