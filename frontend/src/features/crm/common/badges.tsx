import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/ui/Badge";
import { STAGE_BADGE, STATUS_BADGE, type Stage, type Status } from "./stages";

export function StageBadge({ stage, onColumn = false }: { stage: Stage; onColumn?: boolean }) {
  const { t } = useTranslation();
  const tone = stage === "lost" && onColumn ? "grey-on-column" : STAGE_BADGE[stage];
  return <Badge tone={tone}>{t(`stages.${stage}`)}</Badge>;
}

export function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation();
  return <Badge tone={STATUS_BADGE[status]}>{t(`statuses.${status}`)}</Badge>;
}

export function LateBadge() {
  const { t } = useTranslation();
  return <Badge tone="raspberry">{t("late")}</Badge>;
}
