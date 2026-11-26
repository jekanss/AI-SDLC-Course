import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import type { Direction } from "@/shared/table/DataTable";
import { keys } from "@/features/crm/common";

export type DealListItem = Schemas["DealListItem"];
export type DealPage = Schemas["DealPage"];
export type DealDetail = Schemas["DealDetail"];
export type DealIn = Schemas["DealIn"];
export type DealSaved = Schemas["DealSaved"];

export type DealListParams = { q: string; sort: string; dir: Direction; page: number };

export function useDealList(params: DealListParams) {
  return useQuery({
    queryKey: keys.list("deals", params),
    queryFn: () => api.get<DealPage>("/deals", params),
    placeholderData: keepPreviousData,
  });
}

export function useDeal(id: number | null) {
  return useQuery({
    queryKey: keys.detail("deals", id ?? 0),
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    enabled: id !== null,
  });
}

export function useSaveDeal() {
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: DealIn }) =>
      id ? api.patch<DealSaved>(`/deals/${id}`, values) : api.post<DealSaved>("/deals", values),
  });
}
