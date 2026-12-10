import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { AUTH_STORAGE_KEY, getSupabase, isCloudConfigured } from "../lib/supabase";

export type Account =
  /** This build has no Supabase project: no account UI at all. */
  | { status: "off" }
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; userId: string; email: string };

export type AuthResult = { ok: true } | { ok: false; message: string };

let account: Account = isCloudConfigured ? { status: "loading" } : { status: "off" };
const listeners = new Set<() => void>();

function setAccount(next: Account) {
  const same =
    next.status === account.status &&
    (next.status !== "signed-in" || (account.status === "signed-in" && account.userId === next.userId && account.email === next.email));
  if (same) return;
  account = next;
  for (const l of listeners) l();
}

const fromSession = (session: Session | null): Account =>
  session?.user ? { status: "signed-in", userId: session.user.id, email: session.user.email ?? "" } : { status: "signed-out" };

/** The login saved on this phone, read directly so an expired login offline still counts as signed in. */
function savedLogin(): Account | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const user = raw ? (JSON.parse(raw) as { user?: { id?: unknown; email?: unknown } }).user : undefined;
    return user && typeof user.id === "string" ? { status: "signed-in", userId: user.id, email: typeof user.email === "string" ? user.email : "" } : null;
  } catch {
    return null;
  }
}

export const getAccount = () => account;

export function subscribeAccount(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const useAccount = () => useSyncExternalStore(subscribeAccount, getAccount, getAccount);

export const isNetworkError = (e: unknown): boolean => {
  const err = e as { name?: string; message?: string; status?: number } | null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (err?.name === "AuthRetryableFetchError" && !(err.status && err.status >= 500)) return true;
  if (err?.name === "AbortError" || err?.name === "TimeoutError") return true;
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|aborterror|timeouterror|timed out/i.test(err?.message ?? "");
};

let started = false;

/** Find out who is signed in on this phone, then follow logins and logouts. */
export async function startAccount() {
  const pending = getSupabase();
  if (!pending || started) return;
  started = true;
  try {
    const supabase = await pending;
    supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "INITIAL_SESSION") setAccount(fromSession(session));
    });
    const { data, error } = await supabase.auth.getSession();
    if (!data.session && error && isNetworkError(error)) setAccount(savedLogin() ?? { status: "signed-out" });
    else setAccount(fromSession(data.session));
  } catch (e) {
    setAccount((isNetworkError(e) && savedLogin()) || { status: "signed-out" });
  }
}

const ALREADY = "That email already has an account. Log in instead.";

/** Plain-language reasons for every way creating an account or logging in can fail. */
export function friendlyError(e: unknown): string {
  const err = e as { code?: string; message?: string; status?: number } | null;
  if (isNetworkError(e)) return "You're offline. Connect to the internet and try again.";
  const message = err?.message ?? "";
  switch (err?.code) {
    case "user_already_exists":
    case "email_exists":
      return ALREADY;
    case "invalid_credentials":
      return "Wrong email or password.";
    case "weak_password":
      return "That password is too weak. Use at least 8 characters.";
    case "email_address_invalid":
      return "That email doesn't look right.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many tries. Wait a minute and try again.";
    case "email_not_confirmed":
      return "This account's email isn't confirmed yet. Ask the app owner to confirm it.";
    case "signup_disabled":
      return "New accounts are switched off right now.";
  }
  if (/already (been )?registered|already exists/i.test(message)) return ALREADY;
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/password/i.test(message) && /at least|short|weak|characters/i.test(message)) return "That password is too short. Use at least 8 characters.";
  if (err?.status && err.status >= 500) return "The account service isn't answering. Try again in a moment.";
  return "Something went wrong. Try again in a moment.";
}

export const MIN_PASSWORD = 8;

function checkForm(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter your email address.";
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  return null;
}

/** Create an account and sign in on this phone. Progress upload is the sync engine's job. */
export async function register(email: string, password: string): Promise<AuthResult> {
  const invalid = checkForm(email, password);
  if (invalid) return { ok: false, message: invalid };
  const pending = getSupabase();
  if (!pending) return { ok: false, message: "Accounts aren't available in this version." };
  try {
    const { data, error } = await (await pending).auth.signUp({ email: email.trim(), password });
    if (error) return { ok: false, message: friendlyError(error) };
    if (data.user && data.user.identities?.length === 0) return { ok: false, message: ALREADY };
    if (!data.session) return { ok: false, message: "Check your inbox to confirm your email, then log in here." };
    setAccount(fromSession(data.session));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: friendlyError(e) };
  }
}

export async function logIn(email: string, password: string): Promise<AuthResult> {
  if (!email.trim() || !password) return { ok: false, message: "Enter your email and password." };
  const pending = getSupabase();
  if (!pending) return { ok: false, message: "Accounts aren't available in this version." };
  try {
    const { data, error } = await (await pending).auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, message: friendlyError(error) };
    setAccount(fromSession(data.session));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: friendlyError(e) };
  }
}

/** Sign out of this phone only. Progress stays on the phone and in the account. */
export async function logOut() {
  const pending = getSupabase();
  if (!pending) return;
  try {
    await (await pending).auth.signOut({ scope: "local" });
  } catch {
    /* the login is removed from the phone before the network call, so offline logout still works */
  }
  setAccount({ status: "signed-out" });
}
