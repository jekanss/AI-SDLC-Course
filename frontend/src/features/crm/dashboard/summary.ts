/**
 * The line under the dashboard's title: "You have 44 open deals worth
 * $2,033,500, and 4 follow-ups are overdue." It's two keys, each with its own
 * count, drawn with `<Trans>` so the figures and the overdue part can be styled.
 */
export type SummaryFigures = { open_deals: number; overdue: number };

export type SummaryPart = { key: string; count?: number };

export function summaryParts({ open_deals, overdue }: SummaryFigures): [SummaryPart, SummaryPart] {
  const open: SummaryPart = open_deals > 0 ? { key: "summary.open", count: open_deals } : { key: "summary.none" };
  const late: SummaryPart =
    overdue > 0 ? { key: "summary.overdue", count: overdue } : { key: "summary.nothingOverdue" };
  return [open, late];
}
