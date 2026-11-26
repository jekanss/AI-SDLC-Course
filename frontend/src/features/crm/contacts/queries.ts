import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import type { Direction } from "@/shared/table/DataTable";
import { keys } from "@/features/crm/common";

export type ContactListItem = Schemas["ContactListItem"];
export type ContactPage = Schemas["ContactPage"];
export type ContactDetail = Schemas["ContactDetail"];
export type ContactIn = Schemas["ContactIn"];

export type ContactListParams = { q: string; sort: string; dir: Direction; page: number; status: string };

export function useContactList(params: ContactListParams) {
  return useQuery({
    queryKey: keys.list("contacts", params),
    queryFn: () => api.get<ContactPage>("/contacts", params),
    placeholderData: keepPreviousData,
  });
}

export function useContact(id: number | null) {
  return useQuery({
    queryKey: keys.detail("contacts", id ?? 0),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled: id !== null,
  });
}

export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: ContactIn }) =>
      id ? api.patch<ContactDetail>(`/contacts/${id}`, values) : api.post<ContactDetail>("/contacts", values),
  });
}
