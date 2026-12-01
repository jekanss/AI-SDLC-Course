/**
 * Supabase Auth's three calls, with `fetch` and the publishable key: signing in
 * with a password, renewing the session and signing out. The publishable key is
 * the only key the browser ever holds.
 */
import { AuthError, reach, type AuthProvider, type Tokens } from "./provider";

type TokenAnswer = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in: number;
};

function toTokens(answer: TokenAnswer): Tokens {
  return {
    accessToken: answer.access_token,
    refreshToken: answer.refresh_token,
    expiresAt: answer.expires_at ?? Math.floor(Date.now() / 1000) + answer.expires_in,
  };
}

export function supabaseAuth(projectUrl: string, publishableKey: string): AuthProvider {
  const base = `${projectUrl.replace(/\/+$/, "")}/auth/v1`;
  const headers = { apikey: publishableKey, "Content-Type": "application/json" };

  async function token(grant: "password" | "refresh_token", body: object): Promise<Tokens> {
    const response = await reach(`${base}/token?grant_type=${grant}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    // Supabase answers 400 for a wrong email or password, and for a spent refresh token.
    if (response.status === 400) throw new AuthError("invalid_credentials");
    if (!response.ok) throw new AuthError("unreachable");
    return toTokens((await response.json()) as TokenAnswer);
  }

  return {
    signIn: (email, password) => token("password", { email, password }),
    refresh: (refreshToken) => token("refresh_token", { refresh_token: refreshToken }),
    async signOut(accessToken) {
      const response = await reach(`${base}/logout`, {
        method: "POST",
        headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      });
      // 401: the session had already ended at Supabase, which is what signing out wants.
      if (!response.ok && response.status !== 401) throw new AuthError("unreachable");
    },
  };
}
