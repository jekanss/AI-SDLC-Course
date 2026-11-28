/**
 * A small `fetch` stub that answers by method and path, such as
 * `"GET /api/contacts"` or `"PATCH /api/deals/:id"`. Every call is recorded.
 */
import { vi } from "vitest";

export type ApiCall = {
  method: string;
  path: string;
  query: URLSearchParams;
  params: Record<string, string>;
  body: unknown;
};

export type Reply = { status: number; body?: unknown };
export type Handler = (call: ApiCall) => unknown | Reply | Promise<unknown | Reply>;

function isReply(value: unknown): value is Reply {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    Object.keys(value).every((k) => k === "status" || k === "body")
  );
}

function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split("/");
  const b = path.split("/");
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function mockApi(routes: Record<string, Handler | unknown> = {}) {
  const table = new Map<string, Handler | unknown>(Object.entries(routes));
  const calls: ApiCall[] = [];

  const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = (init?.method ?? "GET").toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    for (const [key, handler] of table) {
      const [routeMethod, pattern] = key.split(" ");
      const params = routeMethod === method ? match(pattern, url.pathname) : null;
      if (!params) continue;
      const call: ApiCall = { method, path: url.pathname, query: url.searchParams, params, body };
      calls.push(call);
      const result = typeof handler === "function" ? await (handler as Handler)(call) : handler;
      const reply = isReply(result) ? result : { status: 200, body: result };
      if (reply.status === 204) return new Response(null, { status: 204 });
      return new Response(JSON.stringify(reply.body ?? null), {
        status: reply.status,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error(`No mock for ${method} ${url.pathname}${url.search}`);
  });

  vi.stubGlobal("fetch", fetchStub);

  return {
    calls,
    /** Adds or replaces the answer for a route. */
    on(key: string, handler: Handler | unknown) {
      table.set(key, handler);
    },
    /** The calls to one route, such as `"GET /api/contacts"`. */
    callsTo(key: string) {
      const [method, pattern] = key.split(" ");
      return calls.filter((call) => call.method === method && match(pattern, call.path));
    },
  };
}
