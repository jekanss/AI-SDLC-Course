/**
 * Picks the way of signing in from `GET /api/config`: Supabase Auth, or the
 * backend's local sign-in. The answer is kept once it arrives.
 */
import type { components } from "@/shared/api/schema";
import { localAuth } from "./local";
import { AuthError, reach, type AuthProvider } from "./provider";
import { supabaseAuth } from "./supabase";

type ClientConfig = components["schemas"]["ClientConfig"];

async function loadProvider(): Promise<AuthProvider> {
  const response = await reach("/api/config", { method: "GET" });
  if (!response.ok) throw new AuthError("unreachable");
  const config = (await response.json()) as ClientConfig;
  if (config.auth === "local") return localAuth();
  if (!config.supabase_url || !config.supabase_publishable_key) throw new AuthError("unreachable");
  return supabaseAuth(config.supabase_url, config.supabase_publishable_key);
}

let provider: Promise<AuthProvider> | null = null;

export function authProvider(): Promise<AuthProvider> {
  provider ??= loadProvider().catch((error: unknown) => {
    // Asked again next time, once the server can be reached.
    provider = null;
    throw error;
  });
  return provider;
}
