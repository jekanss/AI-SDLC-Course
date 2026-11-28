import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Funnel, FunnelChart, Tooltip, useChartWidth } from "recharts";
import { useFormat } from "@/shared/lib/format";
import { useTokens } from "@/shared/styles/tokens";
import { STAGE_COLOR, type Stage } from "@/features/crm/common";
import { ChartPanel, ChartTable } from "./ChartPanel";
import type { Dashboard } from "./queries";
import styles from "./charts.module.css";

const TOKENS = Object.values(STAGE_COLOR);
/** The funnel takes up to this share of the width, as in the mockup, and the words sit to its right. */
const MOST = 0.46;
const LEAST = 0.3;
const GAP = 6;
const WORDS_GAP = 22;

type Row = { stage: Stage; name: string; value: number; deals: number };
type BandProps = {
  x?: number;
  y?: number;
  upperWidth?: number;
  lowerWidth?: number;
  height?: number;
  payload?: Row;
  parentViewBox?: { x: number; width: number };
  /** Where the words start, from the chart's left. */
  wordsAt?: number;
};

/**
 * The funnel itself. It reads the chart's width, so the bands can narrow when
 * the words beside them are long, as in Spanish at 1280 px.
 */
function SizedFunnel({
  rows,
  wordsWidth,
  Band,
}: {
  rows: Row[];
  wordsWidth: number;
  Band: (props: BandProps) => ReactNode;
}) {
  const width = useChartWidth() ?? 0;
  const funnel = Math.max(width * LEAST, Math.min(width * MOST, width - wordsWidth - WORDS_GAP));
  return (
    <Funnel
      data={rows}
      dataKey="value"
      nameKey="name"
      width={funnel}
      lastShapeType="rectangle"
      shape={(props: BandProps) => <Band {...props} wordsAt={funnel + WORDS_GAP} />}
      activeShape={(props: BandProps) => <Band {...props} wordsAt={funnel + WORDS_GAP} />}
    />
  );
}

/** How much value reached each stage, from New to Won, over the last 12 months (decision 8). */
export function FunnelPanel({ data }: { data: Dashboard }) {
  const { t } = useTranslation(["dashboard", "common"]);
  const format = useFormat();
  const colors = useTokens(TOKENS);
  const rows: Row[] = data.funnel.map((step) => ({
    stage: step.stage as Stage,
    name: t(`common:stages.${step.stage}`),
    value: step.value,
    deals: step.deals,
  }));

  // Each band, with its stage, value and number of deals beside it. Its color comes from the
  // tokens rather than the data, so switching the mode recolors it without replaying the animation.
  const Band = ({
    x = 0,
    y = 0,
    upperWidth = 0,
    lowerWidth = 0,
    height = 0,
    payload,
    parentViewBox,
    wordsAt = 0,
  }: BandProps) => {
    if (!payload) return null;
    const fill = colors[STAGE_COLOR[payload.stage]];
    const middle = x + upperWidth / 2;
    const top = upperWidth / 2;
    // The last band narrows a little, so the funnel ends in a spout.
    const bottom = (payload.stage === "won" ? upperWidth * 0.8 : lowerWidth) / 2;
    const y1 = y + GAP;
    const y2 = y + height - GAP;
    const wordsX = (parentViewBox?.x ?? 0) + wordsAt;
    return (
      <g>
        {upperWidth > 0 ? (
          <path
            d={`M${middle - top},${y1} L${middle + top},${y1} L${middle + bottom},${y2} L${middle - bottom},${y2} Z`}
            fill={fill}
            stroke={fill}
            strokeWidth={GAP}
            strokeLinejoin="round"
          />
        ) : null}
        <text x={wordsX} y={y + 19} className={styles.bandName}>
          {payload.name}
        </text>
        <text x={wordsX} y={y + 38} className={styles.bandValue}>
          {format.moneyShort(payload.value)}
          <tspan className={styles.bandCount}>{` · ${t("charts.funnel.count", { count: payload.deals })}`}</tspan>
        </text>
      </g>
    );
  };

  // About how wide the longest words are: Instrument Sans at 14 and 13 px, and JetBrains Mono at 13 px.
  const wordsWidth = Math.max(
    ...rows.map((row) =>
      Math.max(
        row.name.length * 8.2,
        format.moneyShort(row.value).length * 7.8 + ` · ${t("charts.funnel.count", { count: row.deals })}`.length * 6.4,
      ),
    ),
  );

  const chart = (
    <div className={styles.chart} data-chart="funnel">
      <FunnelChart
        responsive
        style={{ width: "100%", height: rows.length * 52 }}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={t("charts.funnel.title")}
      >
        <Tooltip
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as Row | undefined;
            return active && row ? (
              <div className={styles.tooltip}>
                <span>{row.name}</span>
                <b className="num">{format.money(row.value)}</b>
                <span>{t("charts.funnel.count", { count: row.deals })}</span>
              </div>
            ) : null;
          }}
        />
        <SizedFunnel rows={rows} wordsWidth={wordsWidth} Band={Band} />
      </FunnelChart>
    </div>
  );

  const table = (
    <ChartTable
      caption={t("charts.funnel.title")}
      columns={[
        { label: t("charts.funnel.stage") },
        { label: t("charts.funnel.value"), numeric: true },
        { label: t("charts.funnel.deals"), numeric: true },
      ]}
      rows={rows.map((row) => [row.name, format.money(row.value), format.number(row.deals)])}
    />
  );

  return <ChartPanel title={t("charts.funnel.title")} subtitle={t("charts.funnel.sub")} chart={chart} table={table} />;
}
