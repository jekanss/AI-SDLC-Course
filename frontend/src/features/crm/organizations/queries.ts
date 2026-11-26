import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import type { Direction } from "@/shared/table/DataTable";
import { keys } from "@/features/crm/common";

export type OrganizationListItem = Schemas["OrganizationListItem"];
export type OrganizationPage = Schemas["OrganizationPage"];
export type OrganizationDetail = Schemas["OrganizationDetail"];
export type OrganizationIn = Schemas["OrganizationIn"];
export type OrganizationOption = Schemas["Option"];

export type OrganizationListParams = { q: string; sort: string; dir: Direction; page: number };

export function useOrganizationList(params: OrganizationListParams) {
  return useQuery({
    queryKey: keys.list("organizations", params),
    queryFn: () => api.get<OrganizationPage>("/organizations", params),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number | null) {
  return useQuery({
    queryKey: keys.detail("organizations", id ?? 0),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    enabled: id !== null,
  });
}

export function useIndustries(enabled = true) {
  return useQuery({
    queryKey: keys.industries(),
    queryFn: () => api.get<string[]>("/organizations/industries"),
    enabled,
  });
}

export function fetchOrganizationOptions(q: string) {
  return api.get<OrganizationOption[]>("/organizations/options", { q });
}

export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: OrganizationIn }) =>
      id
        ? api.patch<OrganizationDetail>(`/organizations/${id}`, values)
        : api.post<OrganizationDetail>("/organizations", values),
  });
}
