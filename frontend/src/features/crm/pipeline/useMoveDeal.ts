import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/lib/forms";
import { useMessages } from "@/shared/ui/Messages";
import { keys, useDealNotice, type Stage } from "@/features/crm/common";
import { cardOf, moveCard, type Board } from "./pipelineMath";
import type { Moved } from "./queries";

const MOVE_KEY = ["pipeline", "move"] as const;

type Variables = { id: number; stage: Stage; index: number };
type Context = { previous: Board | undefined; name: string };

/**
 * Moves a card. Before the request, the cached board is moved with
 * `pipelineMath`, so the cards and every total change at once. The server's
 * board replaces it when the answer comes. If the move fails, the old board
 * comes back, with a message saying why.
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  const { t } = useTranslation("pipeline");
  const { show } = useMessages();
  const showNotice = useDealNotice();

  // Only the last of several quick moves writes the board: an earlier answer
  // doesn't know about the moves made after it.
  const isLast = () => queryClient.isMutating({ mutationKey: MOVE_KEY }) <= 1;

  const { mutate } = useMutation<Moved, unknown, Variables, Context>({
    mutationKey: MOVE_KEY,
    mutationFn: ({ id, stage, index }) => api.post<Moved>(`/deals/${id}/move`, { stage, index }),
    // The board comes back with the answer; everything else is refreshed.
    meta: { keep: keys.pipeline() },
    onMutate: async ({ id, stage, index }) => {
      await queryClient.cancelQueries({ queryKey: keys.pipeline(), exact: true });
      const previous = queryClient.getQueryData<Board>(keys.pipeline());
      if (previous) queryClient.setQueryData(keys.pipeline(), moveCard(previous, id, stage, index));
      return { previous, name: (previous && cardOf(previous, id)?.name) ?? "" };
    },
    onSuccess: (moved, { id }) => {
      if (isLast()) queryClient.setQueryData(keys.pipeline(), moved.board);
      showNotice(id, moved.notice);
    },
    onError: (error, _variables, context) => {
      if (isLast() && context?.previous) queryClient.setQueryData(keys.pipeline(), context.previous);
      else void queryClient.invalidateQueries({ queryKey: keys.pipeline() });
      show({ text: t("moveFailed", { name: context?.name ?? "", reason: errorText(t, error) }) });
    },
  });

  return useCallback((id: number, stage: Stage, index: number) => mutate({ id, stage, index }), [mutate]);
}
