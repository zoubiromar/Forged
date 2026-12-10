import type { SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { getAccount, isNetworkError, startAccount, subscribeAccount } from "../auth/account";
import { getSupabase, isCloudConfigured } from "../lib/supabase";
import { actions, getState, subscribeState, toCloud } from "../store/store";
import type { AppState } from "../store/types";
import { type Remote, syncOnce } from "./engine";

export type SyncStatus = "off" | "signed-out" | "syncing" | "synced" | "offline" | "error";

export interface SyncInfo {
  status: SyncStatus;
  /** When this phone last finished a sync with the signed-in account. */
  lastSyncedAt: number | null;
}

const META_KEY = "forge:sync:v1";
/** How long after a change the phone waits before saving it to the account. */
export const SYNC_DELAY = 3000;

export class OfflineError extends Error {}

/** A stalled connection gives up after this long instead of leaving the sync hanging. */
const REQUEST_TIMEOUT = 20000;

const timeout = () => (typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(REQUEST_TIMEOUT) : new AbortController().signal);

/** The signed-in account's row in forge_state. */
export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  const table = () => client.from("forge_state");
  const check = <T extends { error: { message: string; code?: string } | null }>(res: T) => {
    if (res.error)
      throw isNetworkError(res.error) ? new OfflineError(res.error.message) : Object.assign(new Error(res.error.message), { code: res.error.code });
    return res;
  };
  return {
    async pull() {
      const { data } = check(await table().select("state, version").eq("user_id", userId).abortSignal(timeout()).maybeSingle());
      return data ? { state: data.state, version: Number(data.version) } : null;
    },
    async insert(state) {
      const res = await table().insert({ user_id: userId, state, version: 1 }).abortSignal(timeout());
      if (res.error?.code === "23505") return "exists";
      check(res);
      return "ok";
    },
    async update(state, version) {
      const { data } = check(
        await table()
          .update({ state, version: version + 1 })
          .eq("user_id", userId)
          .eq("version", version)
          .select("version")
          .abortSignal(timeout()),
      );
      return data && data.length > 0 ? "ok" : "conflict";
    },
  };
}

function readMeta(userId: string): number | null {
  try {
    const meta = JSON.parse(localStorage.getItem(META_KEY) ?? "null") as { userId?: string; lastSyncedAt?: number } | null;
    return meta?.userId === userId && typeof meta.lastSyncedAt === "number" ? meta.lastSyncedAt : null;
  } catch {
    return null;
  }
}

function writeMeta(userId: string, lastSyncedAt: number) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({ userId, lastSyncedAt }));
  } catch {
    /* only the "last synced" time is lost */
  }
}

let info: SyncInfo = { status: isCloudConfigured ? "signed-out" : "off", lastSyncedAt: null };
const listeners = new Set<() => void>();

function setInfo(next: Partial<SyncInfo>) {
  const merged = { ...info, ...next };
  if (merged.status === info.status && merged.lastSyncedAt === info.lastSyncedAt) return;
  info = merged;
  for (const l of listeners) l();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const getSyncInfo = () => info;
export const useSync = () => useSyncExternalStore(subscribe, getSyncInfo, getSyncInfo);

let applying = false;
let running: Promise<SyncStatus> | null = null;
let queued: Promise<SyncStatus> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let failures = 0;
let lastAttempt = 0;

/** After a failed sync, try again on its own: 15 s, 30 s, 1 min… up to every 5 minutes. */
function scheduleRetry(ok: boolean) {
  clearTimeout(retryTimer);
  retryTimer = undefined;
  if (ok) {
    failures = 0;
    return;
  }
  failures++;
  retryTimer = setTimeout(() => void syncNow(), Math.min(300000, 15000 * 2 ** (failures - 1)));
}

async function runSync(): Promise<SyncStatus> {
  const acct = getAccount();
  const pending = getSupabase();
  if (acct.status !== "signed-in" || !pending) return info.status;
  lastAttempt = Date.now();
  setInfo({ status: "syncing" });
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new OfflineError("offline");
    const client = await pending;
    const { data, error } = await client.auth.getSession();
    if (!data.session) throw error && isNetworkError(error) ? new OfflineError(error.message) : new Error("Not signed in");
    await syncOnce(supabaseRemote(client, acct.userId), {
      read: () => toCloud(getState()),
      apply: (merged) => {
        applying = true;
        try {
          actions.applySynced(merged);
        } finally {
          applying = false;
        }
      },
    });
    if (getAccount() !== acct) return info.status;
    const now = Date.now();
    writeMeta(acct.userId, now);
    setInfo({ status: "synced", lastSyncedAt: now });
    scheduleRetry(true);
  } catch (e) {
    if (getAccount() !== acct) return info.status;
    setInfo({ status: e instanceof OfflineError || isNetworkError(e) ? "offline" : "error" });
    scheduleRetry(false);
  }
  return info.status;
}

/** Sync now. If a sync is already running, one more runs after it so every change so far is included. */
export function syncNow(): Promise<SyncStatus> {
  clearTimeout(timer);
  timer = undefined;
  if (!running) {
    running = runSync().finally(() => {
      running = null;
    });
    return running;
  }
  queued ??= running.then(() => {
    queued = null;
    return syncNow();
  });
  return queued;
}

const cloudPart = (s: AppState) => [s.logs, s.settings, s.settingsAt, s.deleted, s.onboarded] as const;

let started = false;

/** Start following logins and changes. Safe to call more than once; does nothing in a build without accounts. */
export function startSync() {
  if (!isCloudConfigured || started || typeof window === "undefined") return;
  started = true;

  let lastUser: string | null = null;
  const onAccount = () => {
    const acct = getAccount();
    if (acct.status === "signed-in") {
      if (acct.userId === lastUser) return;
      lastUser = acct.userId;
      setInfo({ status: "syncing", lastSyncedAt: readMeta(acct.userId) });
      void syncNow();
    } else {
      lastUser = null;
      clearTimeout(timer);
      timer = undefined;
      clearTimeout(retryTimer);
      retryTimer = undefined;
      failures = 0;
      setInfo({ status: acct.status === "loading" ? "syncing" : "signed-out", lastSyncedAt: null });
    }
  };
  subscribeAccount(onAccount);
  onAccount();

  let prev = cloudPart(getState());
  subscribeState(() => {
    const next = cloudPart(getState());
    const changed = next.some((v, i) => v !== prev[i]);
    prev = next;
    if (!changed || applying || getAccount().status !== "signed-in") return;
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), SYNC_DELAY);
  });

  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (Date.now() - lastAttempt > 15000) void syncNow();
    } else if (timer) {
      void syncNow();
    }
  });

  void startAccount();
}

/** "Synced · 2 min ago" and friends, for Settings. */
export function syncLabel(sync: SyncInfo, now = Date.now()): string {
  switch (sync.status) {
    case "syncing":
      return "Syncing…";
    case "offline":
      return "Offline · will sync when online";
    case "error":
      return "Couldn't sync · will try again";
    case "signed-out":
      return "Not backed up";
    case "off":
      return "";
  }
  if (!sync.lastSyncedAt) return "Synced";
  const mins = Math.floor((now - sync.lastSyncedAt) / 60000);
  if (mins < 1) return "Synced · just now";
  if (mins < 60) return `Synced · ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Synced · ${hours} h ago`;
  return `Synced · ${new Date(sync.lastSyncedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}
