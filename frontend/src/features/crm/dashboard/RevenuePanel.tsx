import { useTranslation } from "react-i18next";
import { Area, AreaChart, CartesianGrid, ReferenceArea, ReferenceDot, Tooltip, XAxis, YAxis } from "recharts";
import { useFormat } from "@/shared/lib/format";
import { useTokens } from "@/shared/styles/tokens";
import { bestMonthIndex, niceTicks } from "./chartMath";
import { ChartPanel, ChartTable } from "./ChartPanel";
import type { Dashboard } from "./queries";
import styles from "./charts.module.css";

const TOKENS = [
  "--chart-revenue-line",
  "--chart-revenue-fill",
  "--chart-grid",
  "--chart-axis",
  "--chart-band",
  "--chart-label-bg",
  "--chart-label-text",
  "--chart-point-ring",
  "--text-sea-green",
] as const;

type Row = { month: string; revenue: number };
type TickProps = { x?: number; y?: number; payload?: { value: string }; index?: number };
type ShapeProps = { x?: number; y?: number; width?: number; height?: number; cx?: number; cy?: number };

/** Revenue won in each of the last 12 months, with the best month and the current one marked. */
export function RevenuePanel({ data }: { data: Dashboard }) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const colors = useTokens(TOKENS);
  const rows: Row[] = data.months.map((month) => ({ month: month.month, revenue: month.revenue }));
  const last = rows.length - 1;
  const best = bestMonthIndex(rows);
  const total = rows.reduce((sum, row) => sum + row.revenue, 0);
  const ticks = niceTicks(Math.max(...rows.map((row) => row.revenue)));
  const axisWidth = Math.ceil(Math.max(...ticks.map((tick) => format.moneyShort(tick).length)) * 7.4 + 14);

  const MonthTick = ({ x = 0, y = 0, payload, index = 0 }: TickProps) => {
    const iso = payload?.value ?? "";
    const current = index === last;
    const startsYear = index === 0 || iso.endsWith("-01-01");
    const below = current ? t("charts.revenue.soFar") : startsYear ? iso.slice(0, 4) : null;
    return (
      <g transform={`translate(${x},${y})`}>
        <text dy={12} textAnchor="middle" className={current ? styles.current : styles.tick}>
          {format.monthAxis(iso)}
        </text>
        {below ? (
          <text dy={27} textAnchor="middle" className={current ? `${styles.current} ${styles.sans}` : styles.year}>
            {below}
          </text>
        ) : null}
      </g>
    );
  };

  // The current month isn't over, so it sits on a pale band from halfway back to the month before.
  const SoFarBand = ({ x = 0, y = 0, width = 0, height = 0 }: ShapeProps) => (
    <rect x={x + width / 2} y={y - 8} width={width / 2 + 24} height={height + 8} rx={8} fill={colors["--chart-band"]} />
  );

  const BestLabel = ({ cx = 0, cy = 0 }: ShapeProps) => {
    const text = format.money(rows[best].revenue);
    const width = text.length * 7.6 + 20;
    return (
      <g transform={`translate(${cx},${cy - 26})`} className={styles.pill}>
        <rect x={-width / 2} y={-12} width={width} height={24} rx={12} fill={colors["--chart-label-bg"]} />
        <text y={4} textAnchor="middle" fill={colors["--chart-label-text"]}>
          {text}
        </text>
      </g>
    );
  };

  const CurrentLabel = ({ cx = 0, cy = 0 }: ShapeProps) => (
    <text x={cx} y={cy + 24} textAnchor="middle" className={styles.current}>
      {format.money(rows[last].revenue)}
    </text>
  );

  const Dot = ({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
    index === best || index === last ? (
      <circle
        key={index}
        cx={cx}
        cy={cy}
        r={5}
        fill={colors["--chart-point-ring"]}
        stroke={colors["--chart-revenue-line"]}
        strokeWidth={2.5}
      />
    ) : (
      <g key={index} />
    );

  const chart = (
    <div className={styles.chart} data-chart="revenue">
      <AreaChart
        responsive
        style={{ width: "100%", height: 272 }}
        data={rows}
        margin={{ top: 32, right: 8, bottom: 0, left: 0 }}
        title={t("charts.revenue.title")}
      >
        <CartesianGrid vertical={false} stroke={colors["--chart-grid"]} />
        <ReferenceArea x1={rows[last - 1]?.month} x2={rows[last]?.month} shape={<SoFarBand />} ifOverflow="visible" />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          interval={0}
          height={40}
          padding={{ left: 16, right: 32 }}
          tick={<MonthTick />}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          ticks={ticks}
          domain={[0, ticks[ticks.length - 1]]}
          tickFormatter={(value: number) => format.moneyShort(value)}
          tick={{ fill: colors["--chart-axis"] }}
          width={axisWidth}
        />
        <Tooltip
          cursor={{ stroke: colors["--chart-grid"], strokeWidth: 2 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <div className={styles.tooltip}>
                <span>{format.monthYear(String(payload[0].payload.month))}</span>
                <b className="num">{format.money(Number(payload[0].value))}</b>
              </div>
            ) : null
          }
        />
        <Area
          type="monotone"
          dataKey="revenue"
          name={t("charts.revenue.revenue")}
          stroke={colors["--chart-revenue-line"]}
          strokeWidth={2.5}
          fill={colors["--chart-revenue-fill"]}
          fillOpacity={0.12}
          dot={<Dot />}
          activeDot={{
            r: 5,
            fill: colors["--chart-point-ring"],
            stroke: colors["--chart-revenue-line"],
            strokeWidth: 2.5,
          }}
        />
        {best >= 0 ? (
          <ReferenceDot x={rows[best].month} y={rows[best].revenue} shape={<BestLabel />} ifOverflow="visible" />
        ) : null}
        {best !== last ? (
          <ReferenceDot x={rows[last].month} y={rows[last].revenue} shape={<CurrentLabel />} ifOverflow="visible" />
        ) : null}
      </AreaChart>
    </div>
  );

  const table = (
    <ChartTable
      caption={t("charts.revenue.title")}
      columns={[{ label: t("charts.revenue.month") }, { label: t("charts.revenue.revenue"), numeric: true }]}
      rows={rows.map((row, i) => [
        i === last ? `${format.monthYear(row.month)} (${t("charts.revenue.soFar")})` : format.monthYear(row.month),
        format.money(row.revenue),
      ])}
    />
  );

  return (
    <ChartPanel
      title={t("charts.revenue.title")}
      subtitle={
        best >= 0
          ? t("charts.revenue.sub", { total: format.money(total), month: format.monthName(rows[best].month) })
          : t("charts.revenue.subNone")
      }
      chart={chart}
      table={table}
    />
  );
}
