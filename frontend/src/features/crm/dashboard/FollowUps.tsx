import { CalendarDays, CircleAlert } from "lucide-react";
import { useId, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/lib/forms";
import { useFormat } from "@/shared/lib/format";
import { Checkbox } from "@/shared/ui/Checkbox";
import { useMessages } from "@/shared/ui/Messages";
import { Panel } from "@/shared/ui/Panel";
import { RecordLink, type ActivityType } from "@/features/crm/common";
import { TYPE_ICONS } from "@/features/crm/activities";
import { useMarkFollowUpDone, type Dashboard, type FollowUp } from "./queries";
import styles from "./FollowUps.module.css";

type ItemProps = { item: FollowUp; today: string; overdue: boolean; onDone: (item: FollowUp) => void };

function FollowUpItem({ item, today, overdue, onDone }: ItemProps) {
  const { t } = useTranslation(["dashboard", "common"]);
  const format = useFormat();
  const Icon = TYPE_ICONS[item.type as ActivityType];
  const { record } = item;
  return (
    <li className={styles.item} data-follow-up={item.id}>
      <time dateTime={item.follow_up_date} className={styles.date} data-overdue={overdue || undefined}>
        <span aria-hidden="true" className={styles.month}>
          {format.monthShort(item.follow_up_date)}
        </span>
        <b aria-hidden="true" className="num">
          {Number(item.follow_up_date.slice(8, 10))}
        </b>
        <span className="visually-hidden">{t("followUps.dateFor", { date: format.date(item.follow_up_date) })}</span>
      </time>
      <div className={styles.text}>
        <p className={styles.description} translate="no">
          {item.description}
        </p>
        <p className={styles.record}>
          <span className={styles.part}>
            <Icon aria-hidden="true" />
            {t(`common:activityTypes.${item.type}`)}
          </span>
          <span className={styles.part}>
            <span aria-hidden="true">·</span>
            <RecordLink kind={record.kind} id={record.id}>
              {record.name}
            </RecordLink>
          </span>
          {record.kind === "deal" || record.organization ? (
            <span className={styles.part}>
              <span aria-hidden="true">·</span>
              {record.kind === "deal" ? t("followUps.deal") : <span translate="no">{record.organization?.name}</span>}
            </span>
          ) : null}
        </p>
      </div>
      <div className={styles.side}>
        <span className={styles.distance} data-overdue={overdue || undefined}>
          {format.followUpDistance(item.follow_up_date, today)}
        </span>
        <Checkbox
          checked={false}
          onCheckedChange={(checked) => checked && onDone(item)}
          label={t("followUps.done")}
          ariaLabel={t("followUps.doneFor", { description: item.description })}
        />
      </div>
    </li>
  );
}

/**
 * Overdue follow-ups first, then those due in the next 7 days. Ticking Done
 * removes one straight away, while the change is saved.
 */
export function FollowUpsPanel({ data }: { data: Dashboard }) {
  const { t } = useTranslation("dashboard");
  const { show } = useMessages();
  const titleId = `follow-ups${useId().replace(/:/g, "")}`;
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  // Where the focus goes once a ticked follow-up has left the list.
  const [focusNext, setFocusNext] = useState<number | "empty" | null>(null);
  const markDone = useMarkFollowUpDone((id, error) => {
    setDone((ids) => new Set([...ids].filter((other) => other !== id)));
    show({ text: errorText(t, error) });
  });

  const overdue = data.follow_ups.overdue.filter((item) => !done.has(item.id));
  const upcoming = data.follow_ups.upcoming.filter((item) => !done.has(item.id));
  const shown = [...overdue, ...upcoming];

  useLayoutEffect(() => {
    if (focusNext === null) return;
    const panel = document.getElementById(titleId)?.closest("section");
    const target =
      focusNext === "empty"
        ? panel?.querySelector<HTMLElement>("[data-empty]")
        : panel?.querySelector<HTMLElement>(`[data-follow-up="${focusNext}"] [role="checkbox"]`);
    target?.focus();
    setFocusNext(null);
  }, [focusNext, titleId]);

  function onDone(item: FollowUp) {
    const at = shown.findIndex((other) => other.id === item.id);
    const next = shown[at + 1] ?? shown[at - 1];
    setFocusNext(next ? next.id : "empty");
    setDone((ids) => new Set(ids).add(item.id));
    markDone(item.id);
  }

  const section = (kind: "overdue" | "comingUp", items: FollowUp[]) =>
    items.length === 0 ? null : (
      <section className={styles.section} aria-labelledby={`${titleId}-${kind}`}>
        <h3 id={`${titleId}-${kind}`} className={styles.heading} data-kind={kind}>
          {kind === "overdue" ? <CircleAlert aria-hidden="true" /> : <CalendarDays aria-hidden="true" />}
          {t("followUps.heading", { label: t(`followUps.${kind}`), n: items.length })}
        </h3>
        <ul className={styles.list}>
          {items.map((item) => (
            <FollowUpItem key={item.id} item={item} today={data.today} overdue={kind === "overdue"} onDone={onDone} />
          ))}
        </ul>
      </section>
    );

  return (
    <Panel title={t("followUps.title")} titleId={titleId} subtitle={t("followUps.sub")} data-panel="follow-ups">
      {shown.length === 0 ? (
        <p className={styles.empty} tabIndex={-1} data-empty="">
          {t("followUps.nothingDue")}
        </p>
      ) : (
        <>
          {section("overdue", overdue)}
          {section("comingUp", upcoming)}
        </>
      )}
    </Panel>
  );
}
