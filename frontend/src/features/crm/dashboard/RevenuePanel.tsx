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

const CHART_HEIGHT = 272;
const AXIS_HEIGHT = 40;
// Where the current month's amount sits from its point: its baseline 24 px below, or 14 px
// above, and the 4 px its letters reach under the baseline.
const LABEL_BELOW = 24;
const LABEL_ABOVE = 14;
const LABEL_DESCENT = 4;

type Row = { month: string; revenue: number };
type TickProps = { x?: number; y?: number; payload?: { value: string }; index?: number };
type ShapeProps = { x?: number; y?: number; width?: number; height?: number; cx?: number; cy?: number };

// Recharts clones these elements and adds its own props (x, y, payload, index...),
// so each one takes what it shows as props and keeps no state of its own. Their
// colors have names of their own: Recharts also passes its default `fill`
// (#ccc on a ReferenceArea, #fff on a ReferenceDot), which would replace ours.

type MonthTickProps = TickProps & { last: number; soFar: string; label: (iso: string) => string };

function MonthTick({ x = 0, y = 0, payload, index = 0, last, soFar, label }: MonthTickProps) {
  const iso = payload?.value ?? "";
  const current = index === last;
  const startsYear = index === 0 || iso.endsWith("-01-01");
  const below = current ? soFar : startsYear ? iso.slice(0, 4) : null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={12} textAnchor="middle" className={current ? styles.current : styles.tick}>
        {label(iso)}
      </text>
      {below ? (
        <text dy={27} textAnchor="middle" className={current ? `${styles.current} ${styles.sans}` : styles.year}>
          {below}
        </text>
      ) : null}
    </g>
  );
}

// The current month isn't over, so it sits on a pale band from halfway back to the month before.
function SoFarBand({ x = 0, y = 0, width = 0, height = 0, tint }: ShapeProps & { tint: string }) {
  return <rect x={x + width / 2} y={y - 8} width={width / 2 + 24} height={height + 8} rx={8} fill={tint} />;
}

function BestLabel({ cx = 0, cy = 0, text, tint, color }: ShapeProps & { text: string; tint: string; color: string }) {
  const width = text.length * 7.6 + 20;
  return (
    <g transform={`translate(${cx},${cy - 26})`} className={styles.pill}>
      <rect x={-width / 2} y={-12} width={width} height={24} rx={12} fill={tint} />
      <text y={4} textAnchor="middle" fill={color}>
        {text}
      </text>
    </g>
  );
}

/**
 * The current month's amount, under its point, or over it when the point is too low for the
 * amount to fit above the month names (early in a month, little has been won yet).
 */
function CurrentLabel({ cx = 0, cy = 0, text, floor }: ShapeProps & { text: string; floor: number }) {
  const below = cy + LABEL_BELOW + LABEL_DESCENT <= floor;
  return (
    <text
      x={cx}
      y={below ? cy + LABEL_BELOW : cy - LABEL_ABOVE}
      textAnchor="middle"
      className={below ? styles.current : `${styles.current} ${styles.halo}`}
    >
      {text}
    </text>
  );
}

type DotProps = { cx?: number; cy?: number; index?: number; marked: number[]; fill: string; stroke: string };

/** A point only on the marked months (the best one and the current one). */
function Dot({ cx, cy, index = -1, marked, fill, stroke }: DotProps) {
  if (!marked.includes(index)) return <g key={index} />;
  return <circle key={index} cx={cx} cy={cy} r={5} fill={fill} stroke={stroke} strokeWidth={2.5} />;
}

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

  const chart = (
    <div className={styles.chart} data-chart="revenue">
      <AreaChart
        responsive
        style={{ width: "100%", height: CHART_HEIGHT }}
        data={rows}
        margin={{ top: 32, right: 8, bottom: 0, left: 0 }}
        title={t("charts.revenue.title")}
      >
        <CartesianGrid vertical={false} stroke={colors["--chart-grid"]} />
        <ReferenceArea
          x1={rows[last - 1]?.month}
          x2={rows[last]?.month}
          shape={<SoFarBand tint={colors["--chart-band"]} />}
          ifOverflow="visible"
        />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          interval={0}
          height={AXIS_HEIGHT}
          padding={{ left: 16, right: 32 }}
          tick={<MonthTick last={last} soFar={t("charts.revenue.soFar")} label={format.monthAxis} />}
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
          dot={
            <Dot marked={[best, last]} fill={colors["--chart-point-ring"]} stroke={colors["--chart-revenue-line"]} />
          }
          activeDot={{
            r: 5,
            fill: colors["--chart-point-ring"],
            stroke: colors["--chart-revenue-line"],
            strokeWidth: 2.5,
          }}
        />
        {best >= 0 ? (
          <ReferenceDot
            x={rows[best].month}
            y={rows[best].revenue}
            shape={
              <BestLabel
                text={format.money(rows[best].revenue)}
                tint={colors["--chart-label-bg"]}
                color={colors["--chart-label-text"]}
              />
            }
            ifOverflow="visible"
          />
        ) : null}
        {best !== last ? (
          <ReferenceDot
            x={rows[last].month}
            y={rows[last].revenue}
            shape={<CurrentLabel text={format.money(rows[last].revenue)} floor={CHART_HEIGHT - AXIS_HEIGHT} />}
            ifOverflow="visible"
          />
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
