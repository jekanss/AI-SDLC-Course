/**
 * The session: the signed-in person's tokens, kept in local storage under
 * `accountable.session`, so a refresh or a browser restart keeps the person
 * signed in. Every tab shares it: local storage is the one copy, and the
 * `storage` event tells this tab when another one changes it.
 *
 * The token is renewed before any request made within a minute of its end. A
 * session that can't be renewed, or that the API refuses, ends with the
 * "session ended" message.
 */
import { useSyncExternalStore } from "react";
import { authProvider } from "./index";
import type { Tokens } from "./provider";

export const SESSION_STORAGE_KEY = "accountable.session";
/** The token is renewed when less than this is left. */
export const RENEW_BEFORE_SECONDS = 60;

export type Session = Tokens;
/** Signed out after the session ended on its own, rather than by signing out. */
type Ended = { ended: true };
type Stored = Session | Ended | null;

export type SessionState = { session: Session | null; ended: boolean };

const SIGNED_OUT: SessionState = { session: null, ended: false };
const ENDED: SessionState = { session: null, ended: true };

// Used only when local storage is switched off; the session then lasts until a refresh.
let memory: string | null = null;

function readRaw(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return memory;
  }
}

function write(value: Stored) {
  const raw = value === null ? null : JSON.stringify(value);
  try {
    if (raw === null) localStorage.removeItem(SESSION_STORAGE_KEY);
    else localStorage.setItem(SESSION_STORAGE_KEY, raw);
  } catch {
    memory = raw;
  }
  notify();
}

function parse(raw: string | null): SessionState {
  if (!raw) return SIGNED_OUT;
  try {
    const stored = JSON.parse(raw) as Stored;
    if (stored && "ended" in stored) return ENDED;
    if (stored && typeof stored.accessToken === "string" && typeof stored.expiresAt === "number") {
      return { session: stored, ended: false };
    }
  } catch {
    // Not ours, or damaged: treated as signed out below.
  }
  return SIGNED_OUT;
}

// The last state read, kept while the stored text is the same, so React sees a stable snapshot.
let snapshot: { raw: string | null; state: SessionState } = { raw: null, state: SIGNED_OUT };

/** The session as it stands now, in this tab or another. */
export function sessionState(): SessionState {
  const raw = readRaw();
  if (raw !== snapshot.raw) snapshot = { raw, state: parse(raw) };
  return snapshot.state;
}

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/** Calls `listener` whenever the session changes, here or in another tab. */
export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    // `key` is null when another tab cleared the whole storage.
    if (event.key === SESSION_STORAGE_KEY || event.key === null) notify();
  });
}

/** The session, re-rendering when it starts or ends, here or in another tab. */
export function useSession(): SessionState {
  return useSyncExternalStore(onSessionChange, sessionState, () => SIGNED_OUT);
}

export function startSession(tokens: Tokens) {
  write(tokens);
}

/**
 * Ends the session with the "session ended" message. With `ifToken`, only when
 * that is still the session's token, so an answer to an old request can't end
 * a newer session.
 */
export function endSession({ ifToken }: { ifToken?: string } = {}) {
  const { session } = sessionState();
  if (!session || (ifToken !== undefined && session.accessToken !== ifToken)) return;
  write({ ended: true });
}

export async function signIn(email: string, password: string) {
  const provider = await authProvider();
  startSession(await provider.signIn(email, password));
}

/**
 * Signs out here at once, then tells the sign-in service. The session is gone
 * from the browser whatever the service answers; its failure is passed on.
 */
export async function signOut() {
  const { session } = sessionState();
  write(null);
  if (!session) return;
  const provider = await authProvider();
  await provider.signOut(session.accessToken);
}

let renewing: Promise<string | null> | null = null;

async function renew(session: Session): Promise<string | null> {
  try {
    const provider = await authProvider();
    if (!provider.refresh || !session.refreshToken) throw new Error("This session can't be renewed.");
    const tokens = await provider.refresh(session.refreshToken);
    startSession(tokens);
    return tokens.accessToken;
  } catch {
    // The person is told through the "session ended" message on the sign-in screen.
    endSession({ ifToken: session.accessToken });
    return null;
  }
}

/** The token for the next request, renewed first when its end is near. Null when signed out. */
export async function accessToken(): Promise<string | null> {
  const { session } = sessionState();
  if (!session) return null;
  if (session.expiresAt - Date.now() / 1000 > RENEW_BEFORE_SECONDS) return session.accessToken;
  // Requests made while a renewal is under way wait for it, rather than renewing again.
  renewing ??= renew(session).finally(() => {
    renewing = null;
  });
  return renewing;
}
