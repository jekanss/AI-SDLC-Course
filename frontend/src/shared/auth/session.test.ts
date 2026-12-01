import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { clearOnSignOut } from "@/shared/api/queryClient";
import { mockApi } from "@/shared/test/mockApi";
import {
  SESSION_STORAGE_KEY,
  accessToken,
  endSession,
  onSessionChange,
  sessionState,
  signIn,
  signOut,
  startSession,
} from "./session";

const CONFIG = {
  supabase_url: "https://project.supabase.co",
  supabase_publishable_key: "sb_publishable_test",
  auth: "supabase",
};

const now = () => Math.floor(Date.now() / 1000);

function supabase(routes: Record<string, unknown> = {}) {
  return mockApi({ "GET /api/config": CONFIG, ...routes });
}

const answer = (access: string, refresh: string, expiresIn = 3600) => ({
  access_token: access,
  refresh_token: refresh,
  expires_in: expiresIn,
  expires_at: now() + expiresIn,
});

function stored() {
  return JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "null");
}

describe("the session", () => {
  it("is stored on signing in, and starts signed out", async () => {
    supabase({ "POST /auth/v1/token": answer("access-1", "refresh-1") });
    expect(sessionState()).toEqual({ session: null, ended: false });

    await signIn("ana@example.com", "secret");

    expect(stored()).toMatchObject({ accessToken: "access-1", refreshToken: "refresh-1" });
    expect(sessionState().session?.accessToken).toBe("access-1");
    expect(await accessToken()).toBe("access-1");
  });

  it("is renewed within a minute of its end, once for requests made together", async () => {
    const api = supabase({ "POST /auth/v1/token": answer("access-2", "refresh-2") });
    startSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: now() + 30 });

    const tokens = await Promise.all([accessToken(), accessToken()]);

    expect(tokens).toEqual(["access-2", "access-2"]);
    const calls = api.callsTo("POST /auth/v1/token");
    expect(calls).toHaveLength(1);
    expect(calls[0].query.get("grant_type")).toBe("refresh_token");
    expect(calls[0].body).toEqual({ refresh_token: "refresh-1" });
    expect(stored()).toMatchObject({ accessToken: "access-2", refreshToken: "refresh-2" });
  });

  it("isn't renewed while more than a minute is left", async () => {
    const api = supabase();
    startSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: now() + 120 });
    expect(await accessToken()).toBe("access-1");
    expect(api.callsTo("POST /auth/v1/token")).toHaveLength(0);
  });

  it("ends with the message when it can't be renewed", async () => {
    supabase({ "POST /auth/v1/token": { status: 400, body: { error_code: "refresh_token_not_found" } } });
    startSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: now() - 5 });

    expect(await accessToken()).toBeNull();
    expect(sessionState()).toEqual({ session: null, ended: true });
  });

  it("ends with the message when it has nothing to renew with", async () => {
    supabase();
    startSession({ accessToken: "access-1", refreshToken: null, expiresAt: now() + 10 });
    expect(await accessToken()).toBeNull();
    expect(sessionState().ended).toBe(true);
  });

  it("is cleared, with the cache, on signing out, and Supabase is told", async () => {
    const api = supabase({ "POST /auth/v1/logout": { status: 204 } });
    startSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: now() + 3600 });
    const client = new QueryClient();
    const stop = clearOnSignOut(client);
    client.setQueryData(["deals"], ["Q3 Renewal"]);

    await signOut();

    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(sessionState()).toEqual({ session: null, ended: false });
    expect(client.getQueryData(["deals"])).toBeUndefined();
    expect(api.callsTo("POST /auth/v1/logout")[0].headers.get("Authorization")).toBe("Bearer access-1");
    stop();
  });

  it("hears another tab's sign-out, and empties the cache", () => {
    startSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: now() + 3600 });
    const client = new QueryClient();
    const stop = clearOnSignOut(client);
    client.setQueryData(["deals"], ["Q3 Renewal"]);
    let heard = 0;
    const unsubscribe = onSessionChange(() => heard++);

    // Another tab writes local storage, and this one gets a `storage` event.
    localStorage.removeItem(SESSION_STORAGE_KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_STORAGE_KEY }));

    expect(heard).toBe(1);
    expect(sessionState().session).toBeNull();
    expect(client.getQueryData(["deals"])).toBeUndefined();
    unsubscribe();
    stop();
  });

  it("is ended only by an answer to its own token", () => {
    startSession({ accessToken: "access-2", refreshToken: "refresh-2", expiresAt: now() + 3600 });
    endSession({ ifToken: "access-1" });
    expect(sessionState().session?.accessToken).toBe("access-2");
    endSession({ ifToken: "access-2" });
    expect(sessionState()).toEqual({ session: null, ended: true });
  });

  it("treats damaged storage as signed out", () => {
    localStorage.setItem(SESSION_STORAGE_KEY, "{not json");
    expect(sessionState()).toEqual({ session: null, ended: false });
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ accessToken: 12 }));
    expect(sessionState()).toEqual({ session: null, ended: false });
  });
});
