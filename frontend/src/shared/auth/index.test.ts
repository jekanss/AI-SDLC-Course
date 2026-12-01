import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/shared/test/mockApi";

// The choice is kept once made, so each test starts from a fresh module.
async function freshProvider() {
  return (await import("./index")).authProvider;
}

const supabase = {
  supabase_url: "https://project.supabase.co",
  supabase_publishable_key: "sb_publishable_test",
  auth: "supabase",
};

describe("the way of signing in", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("is local sign-in when the config says local, asked for once", async () => {
    const api = mockApi({
      "POST /api/auth/local": { access_token: "local-token", expires_at: 4_102_444_800 },
    });
    const authProvider = await freshProvider();
    const provider = await authProvider();
    await authProvider();

    expect(await provider.signIn("sam@example.com", "accountable-local")).toEqual({
      accessToken: "local-token",
      refreshToken: null,
      expiresAt: 4_102_444_800,
    });
    expect(provider.refresh).toBeUndefined();
    await expect(provider.signOut("local-token")).resolves.toBeUndefined();
    expect(api.callsTo("GET /api/config")).toHaveLength(1);
  });

  it("is Supabase with the config's address and publishable key", async () => {
    const api = mockApi({
      "GET /api/config": supabase,
      "POST /auth/v1/token": { access_token: "a", refresh_token: "r", expires_in: 3600 },
    });
    const provider = await (await freshProvider())();
    await provider.signIn("ana@example.com", "secret");
    expect(api.callsTo("POST /auth/v1/token")[0].headers.get("apikey")).toBe("sb_publishable_test");
  });

  it("can't be reached when the config can't, and is asked for again next time", async () => {
    const api = mockApi({ "GET /api/config": { status: 500 } });
    const authProvider = await freshProvider();
    await expect(authProvider()).rejects.toMatchObject({ code: "unreachable" });

    api.on("GET /api/config", { supabase_url: null, supabase_publishable_key: null, auth: "local" });
    await expect(authProvider()).resolves.toBeDefined();
    expect(api.callsTo("GET /api/config")).toHaveLength(2);
  });

  it("can't be reached when Supabase's settings are missing", async () => {
    mockApi({ "GET /api/config": { ...supabase, supabase_url: null } });
    await expect((await freshProvider())()).rejects.toMatchObject({ code: "unreachable" });
  });

  it("says a wrong local password is wrong, and a failing server unreachable", async () => {
    const api = mockApi({
      "POST /api/auth/local": { status: 401, body: { error: { code: "invalid_credentials", fields: {} } } },
    });
    const provider = await (await freshProvider())();
    await expect(provider.signIn("sam@example.com", "guess")).rejects.toMatchObject({ code: "invalid_credentials" });

    api.on("POST /api/auth/local", { status: 500 });
    await expect(provider.signIn("sam@example.com", "accountable-local")).rejects.toMatchObject({
      code: "unreachable",
    });
  });
});
