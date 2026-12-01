/**
 * What every way of signing in gives: Supabase Auth on the web, or the
 * backend's local sign-in for the tests and `npm run dev:local` (decision 20).
 */

/** A session's tokens. `expiresAt` is in seconds since 1970, as Supabase gives it. */
export type Tokens = {
  accessToken: string;
  /** Null when the session can't be renewed, as with local sign-in. */
  refreshToken: string | null;
  expiresAt: number;
};

export type AuthProvider = {
  signIn: (email: string, password: string) => Promise<Tokens>;
  /** Missing when the session can't be renewed. */
  refresh?: (refreshToken: string) => Promise<Tokens>;
  signOut: (accessToken: string) => Promise<void>;
};

/**
 * `invalid_credentials` for a wrong email or password, `unreachable` when the
 * sign-in service didn't answer, or answered with something unexpected.
 */
export type AuthErrorCode = "invalid_credentials" | "unreachable";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode) {
    super(`Sign-in error: ${code}`);
    this.name = "AuthError";
    this.code = code;
  }
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError;
}

/** `fetch`, with no answer at all turned into `unreachable`. */
export async function reach(input: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new AuthError("unreachable");
  }
}
