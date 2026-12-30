"use client";

/**
 * The account. Signing in happens at the account service, a separate
 * server reached at API_URL; this file keeps what it hands back (two tokens and the account's
 * details) in this browser's localStorage and sends the access token with each
 * request. Progress, code and notes are not part of the account: they stay in
 * this browser as before, and none of these keys is included in a progress export.
 */
import { useSyncExternalStore } from "react";
import { ACCOUNT_KEYS } from "./access";
import { API_URL } from "./site";

export type Account = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  provider: string;
  plan: "FREE" | "PAID";
  /** When a paid plan runs out, as an ISO date; null when it does not. */
  planExpiresAt: string | null;
  /** Worked out by the server from the two fields above. */
  isPaid: boolean;
  createdAt: string;
};

type Tokens = { accessToken: string; refreshToken: string; expiresAt: number | null };
type SignedIn = Tokens & { user: Account };

/** `account` is null while signed out, and for a moment after signing in before the details arrive. */
export type AuthState = { signedIn: boolean; account: Account | null };

const TOKENS = ACCOUNT_KEYS.tokens;
const ACCOUNT = ACCOUNT_KEYS.account;
const CHANGED = "account";
const SIGNED_OUT: AuthState = { signedIn: false, account: null };

function parse<T>(raw: string | null): T | null {
  try {
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

const tokens = () => parse<Tokens>(localStorage.getItem(TOKENS));

/** Bumped on every change, so an older account request cannot overwrite a newer result. */
let accountVersion = 0;

function save(t: Tokens | null, account?: Account | null) {
  accountVersion++;
  if (t) localStorage.setItem(TOKENS, JSON.stringify(t));
  else localStorage.removeItem(TOKENS);
  if (account) localStorage.setItem(ACCOUNT, JSON.stringify(account));
  else if (account === null || !t) localStorage.removeItem(ACCOUNT);
  window.dispatchEvent(new Event(CHANGED));
}

/* ------------------------------------------------------------------ the store */

let seen = "";
let state: AuthState = SIGNED_OUT;

function current(): AuthState {
  const raw = `${localStorage.getItem(TOKENS) ?? ""}\n${localStorage.getItem(ACCOUNT) ?? ""}`;
  if (raw !== seen) {
    seen = raw;
    const t = tokens();
    state = t?.accessToken ? { signedIn: true, account: parse<Account>(localStorage.getItem(ACCOUNT)) } : SIGNED_OUT;
  }
  return state;
}

function subscribe(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  // Signing in or out in another tab.
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Whether someone is signed in, and who. Signed out on the server and until the page has loaded. */
export const useAuth = (): AuthState => useSyncExternalStore(subscribe, current, () => SIGNED_OUT);

/* ------------------------------------------------------------------ requests */

class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type Init = {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  /** Which server to ask: the account service, or the desk, which answers on this site's own address. */
  at?: "accounts" | "desk";
};

async function send<T>(path: string, init: Init & { token?: string } = {}): Promise<T> {
  const desk = init.at === "desk";
  let res: Response;
  try {
    res = await fetch(desk ? path : `${API_URL}${path}`, {
      method: init.method ?? "GET",
      signal: init.signal,
      headers: {
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new Error(`Could not reach ${desk ? "the desk" : "the account service"}. Check your connection and try again.`);
  }
  const data = res.status === 204 ? null : ((await res.json().catch(() => null)) as { error?: { message?: string } } | null);
  if (!res.ok) throw new Refused(data?.error?.message ?? "Something went wrong. Try again in a moment.", res.status);
  return data as T;
}

let refreshing: Promise<Tokens | null> | null = null;

/** Trade the refresh token for a new pair. Shared, so several requests failing at once refresh only once. */
function refresh(): Promise<Tokens | null> {
  refreshing ??= (async () => {
    const t = tokens();
    if (!t) return null;
    try {
      const next = await send<SignedIn>("/auth/refresh", { method: "POST", body: { refreshToken: t.refreshToken } });
      save({ accessToken: next.accessToken, refreshToken: next.refreshToken, expiresAt: next.expiresAt }, next.user);
      return next;
    } catch (e) {
      // Only a refusal ends the session. A lost connection leaves it as it was.
      if (e instanceof Refused && e.status === 401) save(null);
      return null;
    }
  })().finally(() => (refreshing = null));
  return refreshing;
}

/** A request as the signed-in person. An expired access token is renewed once, without them noticing. */
export async function asMe<T>(path: string, init: Init = {}): Promise<T> {
  const t = tokens();
  if (!t) throw new Error("Sign in to do that.");
  try {
    return await send<T>(path, { ...init, token: t.accessToken });
  } catch (e) {
    if (!(e instanceof Refused) || e.status !== 401) throw e;
    const next = await refresh();
    if (!next) throw new Error("You have been signed out. Sign in again.");
    return send<T>(path, { ...init, token: next.accessToken });
  }
}

/* ------------------------------------------------------------------ actions */

const keep = (s: SignedIn) => save({ accessToken: s.accessToken, refreshToken: s.refreshToken, expiresAt: s.expiresAt }, s.user);

/** Make an account. Resolves with "confirm" when a link was sent to the address and must be opened first. */
export async function signUp(email: string, password: string, name?: string): Promise<"in" | "confirm"> {
  const r = await send<SignedIn | { needsEmailConfirmation: true }>("/auth/signup", { method: "POST", body: { email, password, ...(name ? { name } : {}) } });
  if ("needsEmailConfirmation" in r) return "confirm";
  keep(r);
  return "in";
}

export async function logIn(email: string, password: string): Promise<void> {
  keep(await send<SignedIn>("/auth/login", { method: "POST", body: { email, password } }));
}

/** Take tokens that arrived in the address bar (after Google, or a confirmation link) and fetch whose they are. */
export async function acceptTokens(t: Tokens): Promise<Account> {
  save(t, null);
  try {
    return await loadAccount();
  } catch (e) {
    save(null);
    throw e;
  }
}

/** Store an account the service just returned (for example after verifying a payment) and notify listeners. */
export function rememberAccount(user: Account): void {
  const t = tokens();
  if (t) save(t, user);
}

/** Ask the server for the account again, for example to see a plan that has changed. */
export async function loadAccount(): Promise<Account> {
  const version = accountVersion;
  const { user } = await asMe<{ user: Account }>("/auth/me");
  // A payment verification or sign-in may have arrived while this was in flight; keep the newer account.
  if (accountVersion !== version) return current().account ?? user;
  const t = tokens();
  if (t) save(t, user);
  return user;
}

/** Sign out here whatever the server says: someone who asks to be signed out must end up signed out. */
export async function logOut(): Promise<void> {
  const t = tokens();
  save(null);
  if (t) await send("/auth/logout", { method: "POST", token: t.accessToken }).catch(() => {});
}
