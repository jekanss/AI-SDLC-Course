import { useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";

export type Counts = Schemas["Counts"];

/** The side menu's counts: one small call, refreshed after every change. */
export function useCounts() {
  return useQuery({ queryKey: ["counts"], queryFn: () => api.get<Counts>("/counts") });
}
