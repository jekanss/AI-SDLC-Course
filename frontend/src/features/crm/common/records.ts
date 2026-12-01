/** The three kinds of record, their API paths and their query keys. */
import { api, type Schemas } from "@/shared/api/client";

export type RecordKind = "organization" | "contact" | "deal";
export type Plural = "organizations" | "contacts" | "deals";

export const PLURAL: Record<RecordKind, Plural> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
};

/** Query keys: `[plural, "list", params]`, `[plural, id]`, `[plural, id, "timeline"]` and `[plural, "options", q]`. */
export const keys = {
  list: (plural: Plural, params: object) => [plural, "list", params] as const,
  detail: (plural: Plural, id: number) => [plural, id] as const,
  timeline: (plural: "contacts" | "deals", id: number) => [plural, id, "timeline"] as const,
  options: (plural: Plural) => [plural, "options"] as const,
  industries: () => ["organizations", "industries"] as const,
  pipeline: () => ["pipeline"] as const,
  dashboard: () => ["dashboard"] as const,
};

export const recordPath = (kind: RecordKind, id: number) => `/${PLURAL[kind]}/${id}`;

/** A route's `:id`, or null when it isn't a whole number. */
export function parseId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export type Ref = Schemas["Ref"];
/** Who added or last changed a record or an activity: `{ id, name }`. */
export type Author = Schemas["Author"];
export type Notice = Schemas["Notice"];

export type Option = Schemas["Option"];
export type ContactOption = Schemas["ContactOption"];

/** Up to 20 `{ id, name }` pairs for the form's pickers. */
export function fetchOptions<T extends Option = Option>(plural: Plural, q: string) {
  return api.get<T[]>(`/${plural}/options`, { q });
}
