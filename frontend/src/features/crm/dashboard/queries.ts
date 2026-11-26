import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { keys } from "@/features/crm/common";

export type Dashboard = Schemas["Dashboard"];
export type FollowUp = Schemas["FollowUp"];
export type DashboardMonth = Schemas["Month"];

/** Every figure on the dashboard, in one call. */
export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard(),
    queryFn: () => api.get<Dashboard>("/dashboard"),
  });
}

/**
 * Ticks a follow-up done. `onFailed` is given here rather than to `mutate`,
 * so it still runs for each follow-up when several are ticked in a row (choice 28).
 */
export function useMarkFollowUpDone(onFailed: (id: number, error: Error) => void) {
  const mutation = useMutation({
    mutationFn: (id: number) => api.patch(`/activities/${id}`, { done: true }),
    onError: (error, id) => onFailed(id, error),
  });
  return mutation.mutate;
}
