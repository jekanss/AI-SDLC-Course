import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/lib/forms";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useMessages } from "@/shared/ui/Messages";
import { deleteMessage, type DeleteTarget } from "./deleteMessage";
import { keys, PLURAL, type RecordKind } from "./records";

export type DeleteRequest = { kind: RecordKind; id: number; name: string };

type Detail = { counts: Record<string, number> };

type Props = {
  target: DeleteRequest | null;
  onClose: () => void;
  /** After the record is deleted, such as going back to its table. */
  onDeleted?: () => void;
};

/**
 * Asks before deleting a record, with the counts from its detail: "Delete Q3
 * Renewal? Its 5 activities will be deleted."
 */
export function ConfirmDelete({ target, onClose, onDeleted }: Props) {
  const { t } = useTranslation("crm");
  const { show } = useMessages();
  const plural = target ? PLURAL[target.kind] : "organizations";
  const id = target?.id ?? 0;

  const detail = useQuery({
    queryKey: keys.detail(plural, id),
    queryFn: () => api.get<Detail>(`/${plural}/${id}`),
    enabled: target !== null,
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/${plural}/${id}`),
    meta: { keep: [plural, id] },
    onSuccess: () => {
      show({ text: t(`deleted.${target!.kind}`) });
      onClose();
      onDeleted?.();
    },
    onError: (error) => show({ text: errorText(t, error) }),
  });

  let description = t("delete.loading");
  if (target && detail.data) {
    const counts = detail.data.counts;
    const request = { kind: target.kind, name: target.name, counts } as DeleteTarget;
    description = deleteMessage(request, t);
  }

  return (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onClose();
      }}
      title={target ? t(`delete.title.${target.kind}`) : ""}
      description={<span>{description}</span>}
      confirmLabel={t("delete.confirm")}
      busyLabel={t("common:actions.deleting")}
      busy={remove.isPending || !detail.data}
      onConfirm={() => remove.mutate()}
    />
  );
}
