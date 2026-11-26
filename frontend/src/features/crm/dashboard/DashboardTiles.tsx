import { Check, Columns3, Handshake, Percent, TrendingDown, TrendingUp } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useFormat } from "@/shared/lib/format";
import { cssVar } from "@/shared/styles/tokens";
import { STAGE_COLOR, type Stage } from "@/features/crm/common";
import type { Dashboard } from "./queries";
import { Tile } from "./Tile";
import styles from "./DashboardTiles.module.css";

type Props = { data: Dashboard };

/** The first day of the month before `today`'s, as an ISO date. */
export function lastMonthOf(today: string) {
  const [year, month] = today.split("-").map(Number);
  return month === 1 ? `${year - 1}-12-01` : `${year}-${String(month - 1).padStart(2, "0")}-01`;
}

function OpenPipelineTile({ data }: Props) {
  const { t } = useTranslation(["dashboard", "common"]);
  const format = useFormat();
  const { open } = data;
  const empty = open.deals === 0;
  return (
    <Tile
      label={t("tiles.openPipeline")}
      icon={<Columns3 />}
      short={format.moneyShort(open.value)}
      full={format.money(open.value)}
      note={empty ? t("tiles.noOpenDeals") : t("tiles.openDeals", { count: open.deals })}
    >
      <div aria-hidden="true" data-picture="">
        <div className={styles.stack}>
          {empty
            ? null
            : open.by_stage
                .filter((part) => part.value > 0)
                .map((part) => (
                  <i
                    key={part.stage}
                    data-stage={part.stage}
                    style={{ flexGrow: part.value, background: cssVar(STAGE_COLOR[part.stage as Stage]) }}
                  />
                ))}
        </div>
        {empty ? null : (
          <div className={styles.ends}>
            <span>{t("common:stages.new")}</span>
            <span>{t("common:stages.negotiation")}</span>
          </div>
        )}
      </div>
    </Tile>
  );
}

function ExpectedRevenueTile({ data }: Props) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const { open } = data;
  const share = open.value > 0 ? open.expected_revenue / open.value : null;
  return (
    <Tile
      label={t("tiles.expectedRevenue")}
      icon={<Percent />}
      short={format.moneyShort(open.expected_revenue)}
      full={format.money(open.expected_revenue)}
      note={t("tiles.weighted")}
    >
      <div className={styles.meter} aria-hidden="true" data-picture="">
        {share === null ? null : <i style={{ width: `${Math.min(share, 1) * 100}%` }} />}
      </div>
      <p className={styles.words}>
        {share === null ? (
          t("tiles.noOpenDeals")
        ) : (
          <span>
            <Trans
              t={t}
              i18nKey="tiles.shareOfOpen"
              values={{ share: format.share(share) }}
              components={{ b: <b className="num" /> }}
            />
          </span>
        )}
      </p>
    </Tile>
  );
}

function WonThisMonthTile({ data }: Props) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const { this_month: now, last_month: before } = data;
  const lastMonthDate = lastMonthOf(data.today);
  const thisMonth = format.monthName(data.today);
  const lastMonth = format.monthName(lastMonthDate);
  const nothing = now.revenue === 0 && before.revenue === 0;

  let change = t("tiles.nothingBefore", { month: lastMonth });
  let trend: "up" | "down" | null = null;
  if (before.revenue > 0) {
    const share = Math.abs(now.revenue - before.revenue) / before.revenue;
    trend = now.revenue > before.revenue ? "up" : now.revenue < before.revenue ? "down" : null;
    change = trend
      ? t(`tiles.${trend}`, { share: format.share(share), month: lastMonth })
      : t("tiles.same", { month: lastMonth });
  }
  const most = Math.max(now.revenue, before.revenue);
  const rows = [
    { key: "last", month: lastMonthDate, revenue: before.revenue },
    { key: "this", month: data.today, revenue: now.revenue },
  ];
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : null;

  return (
    <Tile
      label={t("tiles.wonThisMonth")}
      icon={<Check />}
      short={format.moneyShort(now.revenue)}
      full={format.money(now.revenue)}
      note={
        nothing ? (
          t("tiles.nothingWon", { last: lastMonth, this: thisMonth })
        ) : (
          <>
            {TrendIcon ? <TrendIcon aria-hidden="true" /> : null}
            <span>{`${t("tiles.deals", { count: now.deals })} · ${change}`}</span>
          </>
        )
      }
    >
      {nothing ? null : (
        <div className={styles.compare}>
          {rows.map((row) => (
            <div key={row.key} className={styles.compareRow}>
              <span>{format.monthAxis(row.month)}</span>
              <span className={styles.compareTrack} aria-hidden="true" data-picture="">
                {row.revenue > 0 ? (
                  <i data-month={row.key} style={{ width: `${(row.revenue / most) * 100}%` }} />
                ) : null}
              </span>
              <span className="num">{format.money(row.revenue)}</span>
            </div>
          ))}
        </div>
      )}
    </Tile>
  );
}

function Ring({ share }: { share: number | null }) {
  const radius = 22;
  const length = 2 * Math.PI * radius;
  return (
    <svg className={styles.ring} width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" data-picture="">
      <circle className={styles.ringTrack} cx="28" cy="28" r={radius} fill="none" strokeWidth="7" />
      {share === null || share === 0 ? null : (
        <circle
          className={styles.ringFill}
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${length * share} ${length}`}
          transform="rotate(-90 28 28)"
        />
      )}
    </svg>
  );
}

function WonYearTile({ data }: Props) {
  const { t } = useTranslation("dashboard");
  const format = useFormat();
  const { year } = data;
  const rate = year.win_rate;
  return (
    <Tile
      label={t("tiles.wonYear")}
      icon={<Handshake />}
      short={format.moneyShort(year.revenue)}
      full={format.money(year.revenue)}
      note={
        rate === null || rate === undefined
          ? t("tiles.nothingClosed")
          : `${t("tiles.yearWon", { count: year.won })} · ${t("tiles.yearLost", { count: year.lost })}`
      }
    >
      <div className={styles.ringRow}>
        <span className={styles.ringBox}>
          <Ring share={rate ?? null} />
          {rate === null || rate === undefined ? null : (
            <span className={styles.ringText} aria-hidden="true">
              {format.share(rate)}
            </span>
          )}
        </span>
        <span>
          {t("tiles.winRate")}
          {rate === null || rate === undefined ? null : (
            <span className="visually-hidden">{` ${format.share(rate)}`}</span>
          )}
          <br />
          {t("tiles.winRateHow")}
        </span>
      </div>
    </Tile>
  );
}

/** The row of four tiles under the dashboard's header. */
export function DashboardTiles({ data }: Props) {
  return (
    <div className={styles.tiles}>
      <OpenPipelineTile data={data} />
      <ExpectedRevenueTile data={data} />
      <WonThisMonthTile data={data} />
      <WonYearTile data={data} />
    </div>
  );
}
