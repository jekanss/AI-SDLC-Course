import { describe, expect, it } from "vitest";
import { mockApi } from "@/shared/test/mockApi";
import { AuthError } from "./provider";
import { supabaseAuth } from "./supabase";

const KEY = "sb_publishable_test";
const auth = () => supabaseAuth("https://project.supabase.co/", KEY);

const tokens = { access_token: "access-1", refresh_token: "refresh-1", expires_in: 3600, expires_at: 2_000_000_000 };

function headerNames(headers: Headers) {
  return [...headers.keys()].sort();
}

describe("Supabase Auth's calls", () => {
  it("sign in with the password grant and the publishable key, and nothing else", async () => {
    const api = mockApi({ "POST /auth/v1/token": tokens });

    expect(await auth().signIn("ana@example.com", "secret")).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: 2_000_000_000,
    });

    const [call] = api.callsTo("POST /auth/v1/token");
    expect(call.query.get("grant_type")).toBe("password");
    expect(call.body).toEqual({ email: "ana@example.com", password: "secret" });
    expect(headerNames(call.headers)).toEqual(["apikey", "content-type"]);
    expect(call.headers.get("apikey")).toBe(KEY);
  });

  it("renew with the refresh token grant, working out the end when Supabase leaves it out", async () => {
    const api = mockApi({ "POST /auth/v1/token": { ...tokens, expires_at: undefined } });
    const before = Math.floor(Date.now() / 1000);

    const renewed = await auth().refresh!("refresh-0");

    expect(renewed.expiresAt).toBeGreaterThanOrEqual(before + 3600);
    const [call] = api.callsTo("POST /auth/v1/token");
    expect(call.query.get("grant_type")).toBe("refresh_token");
    expect(call.body).toEqual({ refresh_token: "refresh-0" });
    expect(headerNames(call.headers)).toEqual(["apikey", "content-type"]);
  });

  it("sign out with the publishable key and the session's own token", async () => {
    const api = mockApi({ "POST /auth/v1/logout": { status: 204 } });
    await auth().signOut("access-1");
    const [call] = api.callsTo("POST /auth/v1/logout");
    expect(call.headers.get("apikey")).toBe(KEY);
    expect(call.headers.get("Authorization")).toBe("Bearer access-1");
  });

  it("take a session Supabase had already ended as signed out", async () => {
    mockApi({ "POST /auth/v1/logout": { status: 401 } });
    await expect(auth().signOut("access-1")).resolves.toBeUndefined();
  });

  it("turn a wrong password into invalid_credentials", async () => {
    mockApi({ "POST /auth/v1/token": { status: 400, body: { error_code: "invalid_credentials" } } });
    await expect(auth().signIn("ana@example.com", "wrong")).rejects.toEqual(new AuthError("invalid_credentials"));
  });

  it("turn no answer, or a failing one, into unreachable", async () => {
    mockApi({
      "POST /auth/v1/token": () => {
        throw new TypeError("Failed to fetch");
      },
      "POST /auth/v1/logout": { status: 500 },
    });
    await expect(auth().signIn("ana@example.com", "secret")).rejects.toMatchObject({ code: "unreachable" });
    await expect(auth().signOut("access-1")).rejects.toMatchObject({ code: "unreachable" });
  });
});
