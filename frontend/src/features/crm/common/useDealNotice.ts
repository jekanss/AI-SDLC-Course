import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/lib/forms";
import { useMessages } from "@/shared/ui/Messages";
import type { Notice } from "./records";

/**
 * What changed by itself when a deal was saved or moved: "Ana Ruiz is now a
 * customer", and **Set close date to today** after a move to Won or Lost when
 * the close date isn't today (decision 7). Nothing changes unless it's pressed.
 */
export function useDealNotice() {
  const { t } = useTranslation("crm");
  const { show } = useMessages();
  const closeToday = useMutation({
    mutationFn: ({ id, today }: { id: number; today: string }) => api.patch(`/deals/${id}`, { close_date: today }),
    onSuccess: () => show({ text: t("notice.closeDateSet") }),
    onError: (error) => show({ text: errorText(t, error) }),
  });

  return useCallback(
    (dealId: number, notice: Notice) => {
      const customer = notice.became_customer ? t("notice.customer", { name: notice.became_customer.name }) : null;
      if (notice.offer_close_today) {
        show({
          text: customer ?? t("notice.closeTodayQuestion"),
          action: {
            label: t("notice.closeToday"),
            onClick: () => closeToday.mutate({ id: dealId, today: notice.today }),
          },
        });
      } else if (customer) {
        show({ text: customer });
      }
    },
    [t, show, closeToday],
  );
}
