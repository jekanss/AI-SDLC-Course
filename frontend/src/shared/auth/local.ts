/**
 * Local sign-in (decision 20): the backend signs in its one test user itself.
 * Its tokens can't be renewed and end with the server, so there's nothing to
 * tell it on signing out.
 */
import type { components } from "@/shared/api/schema";
import { AuthError, reach, type AuthProvider } from "./provider";

type LocalSession = components["schemas"]["LocalSession"];

export function localAuth(): AuthProvider {
  return {
    async signIn(email, password) {
      const response = await reach("/api/auth/local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (response.status === 401) throw new AuthError("invalid_credentials");
      if (!response.ok) throw new AuthError("unreachable");
      const answer = (await response.json()) as LocalSession;
      return { accessToken: answer.access_token, refreshToken: null, expiresAt: answer.expires_at };
    },
    signOut: async () => undefined,
  };
}
