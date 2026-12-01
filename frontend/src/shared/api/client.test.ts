import { describe, expect, it } from "vitest";
import { sessionState, startSession } from "@/shared/auth/session";
import { mockApi } from "@/shared/test/mockApi";
import { TEST_SESSION } from "@/shared/test/render";
import { ApiError, api } from "./client";

const unauthenticated = { status: 401, body: { error: { code: "unauthenticated", fields: {} } } };

describe("the API client", () => {
  it("sends the session's token with every request", async () => {
    startSession(TEST_SESSION);
    const calls = mockApi({
      "GET /api/deals": [],
      "POST /api/deals": { id: 1 },
      "DELETE /api/deals/:id": { status: 204 },
    });

    await api.get("/deals", { q: "acme", page: null });
    await api.post("/deals", { name: "Q3 Renewal" });
    await api.delete("/deals/1");

    expect(calls.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer test-token",
      "Bearer test-token",
      "Bearer test-token",
    ]);
    expect(calls.callsTo("GET /api/deals")[0].query.toString()).toBe("q=acme");
    expect(calls.callsTo("POST /api/deals")[0].headers.get("Content-Type")).toBe("application/json");
  });

  it("sends no token while signed out", async () => {
    const calls = mockApi({ "GET /api/config": { auth: "local" } });
    await api.get("/config");
    expect(calls.calls[0].headers.has("Authorization")).toBe(false);
  });

  it("ends the session on a 401", async () => {
    startSession(TEST_SESSION);
    mockApi({ "GET /api/deals": unauthenticated });

    await expect(api.get("/deals")).rejects.toMatchObject({ status: 401, code: "unauthenticated" });
    expect(sessionState()).toEqual({ session: null, ended: true });
  });

  it("leaves a newer session alone when an older request gets a 401", async () => {
    startSession(TEST_SESSION);
    mockApi({
      "GET /api/deals": () => {
        // Someone signs in again while this request is on its way.
        startSession({ ...TEST_SESSION, accessToken: "newer-token" });
        return unauthenticated;
      },
    });

    await expect(api.get("/deals")).rejects.toBeInstanceOf(ApiError);
    expect(sessionState().session?.accessToken).toBe("newer-token");
  });

  it("gives the API's code and field errors, or network with no answer", async () => {
    startSession(TEST_SESSION);
    mockApi({
      "PATCH /api/deals/:id": { status: 422, body: { error: { code: "validation", fields: { name: "required" } } } },
      "GET /api/deals": () => {
        throw new TypeError("Failed to fetch");
      },
    });

    await expect(api.patch("/deals/1", { name: "" })).rejects.toMatchObject({
      code: "validation",
      fields: { name: "required" },
    });
    await expect(api.get("/deals")).rejects.toMatchObject({ status: 0, code: "network" });
    expect(sessionState().session).not.toBeNull();
  });
});
