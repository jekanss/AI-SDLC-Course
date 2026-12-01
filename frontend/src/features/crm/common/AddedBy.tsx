import { Trans, useTranslation } from "react-i18next";
import { toIsoDate } from "@/shared/lib/dates";
import { useFormat } from "@/shared/lib/format";
import type { Author } from "./records";

/** The day a moment falls on, on this computer's calendar: `2026-11-03`. */
export function localDay(moment: string): string {
  return toIsoDate(new Date(moment));
}

/**
 * Who added a record and when, for its page header's line of context:
 * "Added by Ana Ruiz on Nov 3, 2026". The name is record data, so it isn't translated.
 */
export function AddedBy({ record }: { record: { created_by: Author; created_at: string } }) {
  const { t } = useTranslation("crm");
  const format = useFormat();
  return (
    <span>
      <Trans
        t={t}
        i18nKey="addedBy"
        values={{ name: record.created_by.name, date: format.date(localDay(record.created_at)) }}
        components={{ name: <span translate="no" /> }}
      />
    </span>
  );
}
