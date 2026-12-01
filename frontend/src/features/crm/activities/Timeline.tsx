import { ArrowRight, Briefcase, CalendarClock, Pencil, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { daysBetween } from "@/shared/lib/dates";
import { errorText } from "@/shared/lib/forms";
import { useFormat } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";
import { Checkbox } from "@/shared/ui/Checkbox";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { IconButton } from "@/shared/ui/IconButton";
import { useMessages } from "@/shared/ui/Messages";
import { Panel } from "@/shared/ui/Panel";
import { deleteMessage, RecordLink, StageBadge } from "@/features/crm/common";
import { EditActivityDialog, LogActivityForm, TYPE_ICONS } from "./ActivityForm";
import {
  useDeleteActivity,
  useTimeline,
  useUpdateActivity,
  type ActivityEntry,
  type StageChangeEntry,
  type TimelineEntry,
  type TimelineOwner,
} from "./queries";
import styles from "./Timeline.module.css";

/** `owner` is null on the dashboard, where entries from every record are shown together. */
type EntryProps<E> = { entry: E; today: string; owner: TimelineOwner | null };

function When({ date, today }: { date: string; today: string }) {
  const format = useFormat();
  return (
    <time dateTime={date} className={styles.when} title={format.longDate(date)}>
      {format.relativeDay(date, today)}
    </time>
  );
}

/** Who added an activity, before its date: "Ana Ruiz · 2 days ago". The name is record data. */
function Byline({ entry, today }: { entry: ActivityEntry; today: string }) {
  return (
    <span className={styles.byline}>
      <span className={styles.author} translate="no">
        {entry.created_by.name}
      </span>
      {" · "}
      <When date={entry.date} today={today} />
    </span>
  );
}

type Ref = { id: number; name: string };

/**
 * The record an entry belongs to, when the timeline isn't that record's own:
 * the deal on a contact's timeline, and the contact or deal on the dashboard.
 */
function RecordRef({
  entry,
  owner,
}: {
  entry: { deal: Ref | null; contact?: Ref | null };
  owner: TimelineOwner | null;
}) {
  const { t } = useTranslation("activities");
  if (owner?.kind === "deal") return null;
  if (!owner && entry.contact) {
    return (
      <span className={styles.deal}>
        <UserRound aria-hidden="true" />
        <span className="visually-hidden">{t("onContact")}</span>
        <RecordLink kind="contact" id={entry.contact.id}>
          {entry.contact.name}
        </RecordLink>
      </span>
    );
  }
  if (!entry.deal) return null;
  return (
    <span className={styles.deal}>
      <Briefcase aria-hidden="true" />
      <span className="visually-hidden">{t("onDeal")}</span>
      <RecordLink kind="deal" id={entry.deal.id}>
        {entry.deal.name}
      </RecordLink>
    </span>
  );
}

function FollowUp({ entry, today }: { entry: ActivityEntry; today: string }) {
  const { t } = useTranslation("activities");
  const format = useFormat();
  const { show } = useMessages();
  const update = useUpdateActivity();
  if (!entry.follow_up_date) return null;
  const date = entry.follow_up_date;
  // Shows the new state straight away, while the change is saved.
  const done = update.isPending && update.variables ? Boolean(update.variables.values.done) : entry.done;
  const overdue = !done && daysBetween(date, today) > 0;
  return (
    <div className={[styles.followUp, done ? styles.followUpDone : ""].join(" ")}>
      <CalendarClock aria-hidden="true" />
      <span>{t("followUpOn", { date: format.date(date) })}</span>
      {overdue ? <Badge tone="raspberry">{format.followUpDistance(date, today)}</Badge> : null}
      <Checkbox
        checked={done}
        onCheckedChange={(checked) =>
          update.mutate(
            { id: entry.id, values: { done: checked } },
            { onError: (error) => show({ text: errorText(t, error) }) },
          )
        }
        label={t("done")}
        ariaLabel={t("doneFor", { date: format.date(date) })}
      />
    </div>
  );
}

function ActivityItem({ entry, today, owner }: EntryProps<ActivityEntry>) {
  const { t } = useTranslation("activities");
  const format = useFormat();
  const { show } = useMessages();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const remove = useDeleteActivity(() => {
    setDeleting(false);
    show({ text: t("deleted") });
  });
  const Icon = TYPE_ICONS[entry.type];
  const name = { type: t(`typeLower.${entry.type}`), date: format.relativeDay(entry.date, today) };

  if (!owner) {
    // The dashboard: the description first, then the type and the record, with the time at the right.
    return (
      <li className={[styles.entry, styles.recent].join(" ")}>
        <span className={styles.marker} data-type={entry.type} aria-hidden="true">
          <Icon />
        </span>
        <div className={styles.body}>
          <p className={styles.recentText} translate="no">
            {entry.description}
          </p>
          <p className={styles.recentRecord}>
            <span>{t(`common:activityTypes.${entry.type}`)}</span>
            <RecordRef entry={entry} owner={owner} />
          </p>
        </div>
        <Byline entry={entry} today={today} />
      </li>
    );
  }

  return (
    <li className={styles.entry}>
      <span className={styles.marker} data-type={entry.type} aria-hidden="true">
        <Icon />
      </span>
      <div className={styles.body}>
        <div className={styles.head}>
          <span className={styles.type}>{t(`common:activityTypes.${entry.type}`)}</span>
          <Byline entry={entry} today={today} />
          <RecordRef entry={entry} owner={owner} />
          {owner ? (
            <span className={styles.actions}>
              <IconButton
                size="small"
                label={t("editEntry", name)}
                icon={<Pencil />}
                onClick={() => setEditing(true)}
              />
              <IconButton
                size="small"
                label={t("deleteEntry", name)}
                icon={<Trash2 />}
                onClick={() => setDeleting(true)}
              />
            </span>
          ) : null}
        </div>
        <p className={styles.description} translate="no">
          {entry.description}
        </p>
        {owner ? <FollowUp entry={entry} today={today} /> : null}
      </div>
      {editing ? <EditActivityDialog entry={entry} onClose={() => setEditing(false)} /> : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleting(false);
        }}
        title={t("crm:delete.title.activity")}
        description={deleteMessage({ kind: "activity", type: entry.type }, t)}
        confirmLabel={t("crm:delete.confirm")}
        busyLabel={t("common:actions.deleting")}
        busy={remove.isPending}
        onConfirm={() => remove.mutate(entry.id, { onError: (error) => show({ text: errorText(t, error) }) })}
      />
    </li>
  );
}

function StageChangeItem({ entry, today, owner }: EntryProps<StageChangeEntry>) {
  const { t } = useTranslation("activities");
  const moved = (
    <span className={styles.moved}>
      <Trans
        t={t}
        i18nKey="moved"
        components={{
          from: <StageBadge stage={entry.from_stage} />,
          to: <StageBadge stage={entry.to_stage} />,
        }}
      />
    </span>
  );
  const marker = (
    <span className={styles.marker} data-type="stage" aria-hidden="true">
      <ArrowRight />
    </span>
  );
  if (!owner) {
    // The dashboard: the move, then the deal, with the time at the right.
    return (
      <li className={[styles.entry, styles.recent].join(" ")}>
        {marker}
        <div className={styles.body}>
          {moved}
          <p className={styles.recentRecord}>
            <RecordRef entry={entry} owner={owner} />
          </p>
        </div>
        <When date={entry.date} today={today} />
      </li>
    );
  }
  return (
    <li className={styles.entry}>
      {marker}
      <div className={styles.body}>
        <div className={styles.head}>
          {moved}
          <When date={entry.date} today={today} />
          <RecordRef entry={entry} owner={owner} />
        </div>
      </div>
    </li>
  );
}

type EntriesProps = { entries: TimelineEntry[]; today: string; owner: TimelineOwner | null; labelledBy: string };

/**
 * Timeline entries, newest first. A record's own timeline can edit and delete
 * them; the dashboard's recent activity (`owner` null) shows which record each belongs to.
 */
export function TimelineEntries({ entries, today, owner, labelledBy }: EntriesProps) {
  return (
    <ol className={styles.list} aria-labelledby={labelledBy}>
      {entries.map((entry) =>
        entry.kind === "activity" ? (
          <ActivityItem key={`a${entry.id}`} entry={entry} today={today} owner={owner} />
        ) : (
          <StageChangeItem key={`s${entry.id}`} entry={entry} today={today} owner={owner} />
        ),
      )}
    </ol>
  );
}

/** A contact's or a deal's timeline, newest first, with the Log activity form above it. */
export function TimelinePanel({ owner }: { owner: TimelineOwner }) {
  const { t } = useTranslation("activities");
  const timeline = useTimeline(owner);
  const titleId = `timeline-${owner.kind}-${owner.id}`;
  return (
    <Panel title={t("timeline")} titleId={titleId} className={styles.panel}>
      {timeline.data ? (
        <>
          <LogActivityForm owner={owner} today={timeline.data.today} />
          {timeline.data.entries.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>{t("empty")}</p>
              <p>{t("emptyText")}</p>
            </div>
          ) : (
            <TimelineEntries
              entries={timeline.data.entries}
              today={timeline.data.today}
              owner={owner}
              labelledBy={titleId}
            />
          )}
        </>
      ) : timeline.isError ? (
        <p role="alert">{errorText(t, timeline.error)}</p>
      ) : (
        <p role="status" className={styles.loading}>
          {t("common:loading")}
        </p>
      )}
    </Panel>
  );
}
