import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { useFormat } from "@/shared/lib/format";
import { cssVar, useTokens } from "@/shared/styles/tokens";
import { wonLostTicks } from "./chartMath";
import { ChartPanel, ChartTable, Legend } from "./ChartPanel";
import type { Dashboard } from "./queries";
import styles from "./charts.module.css";

const TOKENS = [
  "--chart-won",
  "--chart-lost",
  "--chart-grid",
  "--chart-axis",
  "--chart-band",
  "--line-strong",
  "--text",
  "--text-muted",
] as const;

type Row = { month: string; won: number; lost: number };
type LabelProps = {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: unknown;
};

/** A bar's number, above a won bar or below a lost one, whichever way Recharts measures the bar. */
function BarNumber({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  value,
  below,
  fill,
}: LabelProps & { below: boolean; fill: string }) {
  const count = Math.abs(Number(value));
  if (!count) return null;
  const top = Math.min(Number(y), Number(y) + Number(height));
  const bottom = Math.max(Number(y), Number(y) + Number(height));
  return (
    <text
      x={Number(x) + Number(width) / 2}
      y={below ? bottom + 15 : top - 7}
      textAnchor="middle"
      fill={fill}
      className={below ? styles.lostLabel : styles.wonLabel}
    >
      {count}
    </text>
  );
}

/** Deals won above the line and lost below it, for each of the last 12 months. */
export function WonLostPanel({ data }: { data: Dashboard }) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const colors = useTokens(TOKENS);
  // Lost deals are negative, so `stackOffset="sign"` draws them below the line.
  const rows: Row[] = data.months.map((month) => ({ month: month.month, won: month.won, lost: -month.lost }));
  const ticks = wonLostTicks(Math.max(...data.months.map((m) => m.won)), Math.max(...data.months.map((m) => m.lost)));
  const plain = (value: unknown) => (Number(value) ? String(Math.abs(Number(value))) : "");

  const chart = (
    <div className={styles.chart} data-chart="won-lost">
      <BarChart
        responsive
        style={{ width: "100%", height: 260 }}
        data={rows}
        stackOffset="sign"
        barSize={22}
        margin={{ top: 20, right: 4, bottom: 0, left: 0 }}
        title={t("charts.wonLost.title")}
      >
        <CartesianGrid vertical={false} stroke={colors["--chart-grid"]} />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          interval={0}
          tickFormatter={(iso: string) => format.monthAxis(iso)}
          tick={{ fill: colors["--chart-axis"] }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          ticks={ticks}
          // Room under the lowest line for the lost bars' numbers.
          domain={[ticks[0] - (ticks[1] - ticks[0]) * 0.35, ticks[ticks.length - 1]]}
          tickFormatter={plain}
          tick={{ fill: colors["--chart-axis"] }}
          width={28}
        />
        <Tooltip
          // Without a stroke of its own, Recharts outlines the band in its default #ccc.
          cursor={{ fill: colors["--chart-band"], stroke: "none" }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as Row | undefined;
            return active && row ? (
              <div className={styles.tooltip}>
                <span>{format.monthYear(row.month)}</span>
                <span>
                  {t("charts.wonLost.won")} <b className="num">{row.won}</b> · {t("charts.wonLost.lost")}{" "}
                  <b className="num">{-row.lost}</b>
                </span>
              </div>
            ) : null;
          }}
        />
        <ReferenceLine y={0} stroke={colors["--line-strong"]} strokeWidth={1.5} />
        <Bar dataKey="won" name={t("charts.wonLost.won")} stackId="deals" fill={colors["--chart-won"]} radius={5}>
          <LabelList dataKey="won" content={<BarNumber below={false} fill={colors["--text"]} />} />
        </Bar>
        <Bar dataKey="lost" name={t("charts.wonLost.lost")} stackId="deals" fill={colors["--chart-lost"]} radius={5}>
          <LabelList dataKey="lost" content={<BarNumber below fill={colors["--text-muted"]} />} />
        </Bar>
      </BarChart>
    </div>
  );

  const table = (
    <ChartTable
      caption={t("charts.wonLost.title")}
      columns={[
        { label: t("charts.wonLost.month") },
        { label: t("charts.wonLost.won"), numeric: true },
        { label: t("charts.wonLost.lost"), numeric: true },
      ]}
      rows={data.months.map((month) => [format.monthYear(month.month), String(month.won), String(month.lost)])}
    />
  );

  return (
    <ChartPanel
      title={t("charts.wonLost.title")}
      subtitle={t("charts.wonLost.sub")}
      legend={
        <Legend
          items={[
            { label: t("charts.wonLost.won"), color: cssVar("--chart-won") },
            { label: t("charts.wonLost.lost"), color: cssVar("--chart-lost") },
          ]}
        />
      }
      chart={chart}
      table={table}
    />
  );
}
