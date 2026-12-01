/**
 * A small `fetch` wrapper for the API. Every request carries the session's token,
 * and a 401 ends the session, which shows the sign-in screen. Errors come back
 * as an `ApiError` with the API's code and its field errors, which the frontend
 * turns into messages.
 */
import { accessToken, endSession } from "@/shared/auth/session";
import type { components } from "./schema";

export type Schemas = components["schemas"];

export class ApiError extends Error {
  readonly status: number;
  /** The API's code, such as `validation` or `not_found`, or `network` when there was no answer. */
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, code: string, fields: Record<string, string> = {}) {
    super(`API error ${status}: ${code}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export type Query = Record<string, string | number | null | undefined>;

function url(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return `/api${path}${text ? `?${text}` : ""}`;
}

function headers(token: string | null, body: unknown): Record<string, string> {
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  };
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const token = await accessToken();
  let response: Response;
  try {
    response = await fetch(url(path, query), {
      method,
      headers: headers(token, body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network");
  }
  if (response.status === 401 && token) endSession({ ifToken: token });
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as Schemas["ErrorBody"] | null)?.error;
    throw new ApiError(response.status, error?.code ?? "server_error", (error?.fields as Record<string, string>) ?? {});
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, undefined, query),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
