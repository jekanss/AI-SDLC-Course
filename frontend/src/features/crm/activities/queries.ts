import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { keys } from "@/features/crm/common";

export type Timeline = Schemas["Timeline"];
export type TimelineEntry = Timeline["entries"][number];
export type ActivityEntry = Schemas["ActivityEntry"];
export type StageChangeEntry = Schemas["StageChangeEntry"];
export type Activity = Schemas["Activity"];
export type ActivityIn = Schemas["ActivityIn"];
export type ActivityPatch = Schemas["ActivityPatch"];

/** Whose timeline: a contact's or a deal's. */
export type TimelineOwner = { kind: "contact" | "deal"; id: number };

const plural = (owner: TimelineOwner) => (owner.kind === "contact" ? "contacts" : "deals");

export function useTimeline(owner: TimelineOwner, enabled = true) {
  return useQuery({
    queryKey: keys.timeline(plural(owner), owner.id),
    queryFn: () => api.get<Timeline>(`/${plural(owner)}/${owner.id}/timeline`),
    enabled,
  });
}

export function useLogActivity() {
  return useMutation({
    mutationFn: (values: ActivityIn) => api.post<Activity>("/activities", values),
  });
}

export function useUpdateActivity() {
  return useMutation({
    mutationFn: ({ id, values }: { id: number; values: ActivityPatch }) =>
      api.patch<Activity>(`/activities/${id}`, values),
  });
}

/**
 * `onDeleted` is passed here rather than to `mutate`: the refresh after a
 * delete removes the entry, and a callback given to `mutate` would be dropped
 * with it.
 */
export function useDeleteActivity(onDeleted?: () => void) {
  return useMutation({
    mutationFn: (id: number) => api.delete(`/activities/${id}`),
    onSuccess: () => onDeleted?.(),
  });
}
