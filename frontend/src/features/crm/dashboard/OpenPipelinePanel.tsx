import { ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useFormat } from "@/shared/lib/format";
import { cssVar } from "@/shared/styles/tokens";
import { STAGE_COLOR, type Stage } from "@/features/crm/common";
import { wordsInEqualColumns, type Fit } from "./chartMath";
import { ChartPanel, ChartTable } from "./ChartPanel";
import type { Dashboard } from "./queries";
import styles from "./OpenPipelinePanel.module.css";

const stageLink = (stage: string) => `/pipeline?stage=${stage}`;

type Part = Dashboard["open"]["by_stage"][number];

/** A stage's words under its part of the bar: its name and number of deals, its value and its expected revenue. */
function StageWords({ part }: { part: Part }) {
  const { t } = useTranslation(["dashboard", "common"]);
  const format = useFormat();
  return (
    <>
      <span className={styles.name}>
        <i className={styles.dot} style={{ background: cssVar(STAGE_COLOR[part.stage as Stage]) }} aria-hidden="true" />
        <span>{t(`common:stages.${part.stage}`)}</span>
        <span aria-hidden="true">{` · ${format.number(part.deals)}`}</span>
        <span className="visually-hidden">{t("charts.funnel.count", { count: part.deals })}</span>
      </span>
      <span className={`${styles.value} num`}>{format.money(part.value)}</span>
      <span className={styles.expected}>
        <Trans
          t={t}
          i18nKey="charts.open.short"
          values={{ value: format.money(part.expected_revenue) }}
          components={{ b: <b className="num" /> }}
        />
      </span>
    </>
  );
}

const width = (element: Element | null | undefined) => element?.getBoundingClientRect().width ?? 0;

/**
 * Measures each stage's words on one line against its part of the bar, so the
 * words switch to equal columns when one doesn't fit. In jsdom nothing has a
 * width, and the rule falls back to the parts' shares.
 */
function useFit(parts: Part[]) {
  const bar = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit | undefined>(undefined);
  const { i18n } = useTranslation();
  const stages = parts.map((part) => part.stage).join(",");
  // The words change with the figures and the language, so they are measured again then.
  const figures = parts.map((part) => `${part.value}:${part.deals}:${part.expected_revenue}`).join(",");
  const { language } = i18n;

  useLayoutEffect(() => {
    if (!bar.current || !ruler.current) return;
    const measure = () => {
      const next: Fit = {
        parts: stages.split(",").map((stage) => width(bar.current?.querySelector(`[data-stage="${stage}"]`))),
        words: [...(ruler.current?.children ?? [])].map(width),
      };
      setFit((before) => (before && JSON.stringify(before) === JSON.stringify(next) ? before : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar.current);
    for (const child of ruler.current.children) observer.observe(child);
    return () => observer.disconnect();
  }, [stages, figures, language]);

  return { bar, ruler, fit };
}

/** The open pipeline as one bar split by stage, with each stage's figures under its part. Plain HTML. */
export function OpenPipelinePanel({ data }: { data: Dashboard }) {
  const { t } = useTranslation(["dashboard", "common"]);
  const format = useFormat();
  const { open } = data;
  const parts = open.by_stage;
  const { bar, ruler, fit } = useFit(parts);
  const even = wordsInEqualColumns(
    parts.map((part) => part.value),
    fit,
  );
  const empty = open.value === 0;

  const chart = (
    <div data-chart="open-pipeline">
      <div ref={bar} className={styles.bar} aria-hidden="true" data-picture="">
        {empty
          ? null
          : parts
              .filter((part) => part.value > 0)
              .map((part) => (
                <Link
                  key={part.stage}
                  to={stageLink(part.stage)}
                  tabIndex={-1}
                  data-stage={part.stage}
                  className={styles.part}
                  style={{ flexGrow: part.value, background: cssVar(STAGE_COLOR[part.stage as Stage]) }}
                />
              ))}
      </div>
      {empty ? (
        <p className={styles.empty}>{t("charts.open.empty")}</p>
      ) : (
        <ul className={styles.words} data-layout={even ? "even" : "aligned"}>
          {parts.map((part) => (
            <li
              key={part.stage}
              style={even ? undefined : { flexGrow: part.value, flexBasis: 0 }}
              data-stage={part.stage}
            >
              <Link to={stageLink(part.stage)} className={styles.stage}>
                <StageWords part={part} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* The words on one line, out of sight, to measure them. */}
      <div ref={ruler} className={styles.ruler} aria-hidden="true">
        {parts.map((part) => (
          <div key={part.stage}>
            <StageWords part={part} />
          </div>
        ))}
      </div>
      <div className={styles.total}>
        <span>
          <Trans
            t={t}
            i18nKey="charts.open.totals"
            values={{ value: format.money(open.value), expected: format.money(open.expected_revenue) }}
            components={{ b: <b className="num" /> }}
          />
        </span>
        <Link to="/pipeline" className={styles.link}>
          {t("charts.open.link")}
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  const table = (
    <ChartTable
      caption={t("charts.open.title")}
      columns={[
        { label: t("charts.open.stage") },
        { label: t("charts.open.deals"), numeric: true },
        { label: t("charts.open.value"), numeric: true },
        { label: t("charts.open.expected"), numeric: true },
      ]}
      rows={parts.map((part) => [
        t(`common:stages.${part.stage}`),
        format.number(part.deals),
        format.money(part.value),
        format.money(part.expected_revenue),
      ])}
    />
  );

  return <ChartPanel title={t("charts.open.title")} subtitle={t("charts.open.sub")} chart={chart} table={table} />;
}
