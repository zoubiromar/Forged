import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { friendlyError } from "../auth/account";
import { sameData } from "../lib/canonical";
import { DEFAULT_SETTINGS } from "../store/store";
import type { CloudState, WorkoutLog } from "../store/types";
import { type Local, syncOnce } from "./engine";
import { supabaseRemote } from "./sync";

/**
 * Runs only when pointed at a real Supabase project (the forge_state migration applied, Confirm email off):
 *   LIVE_SUPABASE_URL=https://xyz.supabase.co LIVE_SUPABASE_ANON_KEY=... npx vitest run src/sync/live.test.ts
 * Each run signs up a few throwaway forge-live-…@example.com users; delete them under Authentication → Users.
 */
const url = process.env.LIVE_SUPABASE_URL;
const key = process.env.LIVE_SUPABASE_ANON_KEY;

const client = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Math.random().toString(36).slice(2, 8);
const email = (who: string) => `forge-live-${run}-${who}@example.com`;
const PASSWORD = "forge-live-test-1";

function log(id: string, finishedAt: number): WorkoutLog {
  return {
    id,
    date: "2026-11-02",
    startedAt: finishedAt - 2700000,
    finishedAt,
    title: `Workout ${id}`,
    tagline: "",
    templateId: "push",
    source: "library",
    focus: ["chest"],
    exercises: [{ exerciseId: "db-floor-press", sets: [{ reps: 10, weight: 30 }] }] as WorkoutLog["exercises"],
    load: { chest: 3 },
    totalSets: 3,
    totalReps: 30,
    volume: 900,
    prs: [],
    updatedAt: finishedAt,
  };
}

const phone = (logs: WorkoutLog[], extra: Partial<CloudState> = {}): CloudState => ({
  version: 2,
  settings: { ...DEFAULT_SETTINGS, name: "Omar" },
  settingsAt: 1000,
  logs,
  deleted: {},
  onboarded: true,
  ...extra,
});

function localPhone(initial: CloudState): Local & { state: CloudState } {
  const local = { state: initial, read: () => local.state, apply: (m: CloudState) => void (local.state = m) };
  return local;
}

async function signUp(c: SupabaseClient, who: string) {
  const { data, error } = await c.auth.signUp({ email: email(who), password: PASSWORD });
  expect(error).toBeNull();
  expect(data.session, "sign-up should sign in at once (Confirm email off)").not.toBeNull();
  return data.user!.id;
}

describe.skipIf(!url || !key)("against a real Supabase project", () => {
  it("signs up instantly, uploads a phone unchanged, and syncs a second phone both ways", async () => {
    const a = client();
    const userId = await signUp(a, "omar");
    const iphone = localPhone(phone([log("a1", 1000), log("a2", 2000), log("a3", 3000)]));
    expect(await syncOnce(supabaseRemote(a, userId), iphone)).toBe(1);
    const row = await a.from("forge_state").select("state, version, updated_at").eq("user_id", userId).single();
    expect(row.error).toBeNull();
    expect(sameData(row.data!.state, iphone.state)).toBe(true);
    expect(Date.parse(row.data!.updated_at)).toBeGreaterThan(Date.now() - 600000);

    const b = client();
    const signIn = await b.auth.signInWithPassword({ email: email("omar"), password: PASSWORD });
    expect(signIn.error).toBeNull();
    const newPhone = localPhone(phone([], { onboarded: false, settingsAt: 0, settings: { ...DEFAULT_SETTINGS } }));
    expect(await syncOnce(supabaseRemote(b, userId), newPhone)).toBe(1);
    expect(newPhone.state.logs.map((l) => l.id)).toEqual(["a1", "a2", "a3"]);
    expect(newPhone.state.settings.name).toBe("Omar");
    expect(newPhone.state.onboarded).toBe(true);

    newPhone.state = { ...newPhone.state, logs: [...newPhone.state.logs, log("b1", 4000)] };
    expect(await syncOnce(supabaseRemote(b, userId), newPhone)).toBe(2);
    iphone.state = { ...iphone.state, logs: iphone.state.logs.filter((l) => l.id !== "a2"), deleted: { a2: 5000 } };
    expect(await syncOnce(supabaseRemote(a, userId), iphone)).toBe(3);
    expect(iphone.state.logs.map((l) => l.id)).toEqual(["a1", "a3", "b1"]);
    expect(await syncOnce(supabaseRemote(b, userId), newPhone)).toBe(3);
    expect(newPhone.state.logs.map((l) => l.id)).toEqual(["a1", "a3", "b1"]);
  });

  it("rejects a save that names a stale version and merges again instead", async () => {
    const a = client();
    const userId = await signUp(a, "race");
    const remote = supabaseRemote(a, userId);
    await syncOnce(remote, localPhone(phone([log("x1", 1000)])));
    expect(await remote.update(phone([]), 99)).toBe("conflict");
    expect(await remote.insert(phone([]))).toBe("exists");

    const b = client();
    await b.auth.signInWithPassword({ email: email("race"), password: PASSWORD });
    const other = localPhone(phone([log("other", 2000)]));
    let once = true;
    const racing = {
      ...remote,
      async update(state: CloudState, version: number) {
        if (once) {
          once = false;
          await syncOnce(supabaseRemote(b, userId), other);
        }
        return remote.update(state, version);
      },
    };
    const mine = localPhone(phone([log("x1", 1000), log("mine", 3000)]));
    expect(await syncOnce(racing, mine)).toBe(3);
    expect(mine.state.logs.map((l) => l.id)).toEqual(["x1", "other", "mine"]);
    const final = await remote.pull();
    expect((final!.state as CloudState).logs.map((l) => l.id)).toEqual(["x1", "other", "mine"]);
  });

  it("keeps every account's progress private", async () => {
    const a = client();
    const aId = await signUp(a, "private-a");
    await syncOnce(supabaseRemote(a, aId), localPhone(phone([log("secret", 1000)])));

    const c = client();
    await signUp(c, "private-c");
    expect(await supabaseRemote(c, aId).pull()).toBeNull();
    const steal = await c.from("forge_state").insert({ user_id: aId, state: {}, version: 1 });
    expect(steal.error?.code).toBe("42501");
    const overwrite = await c.from("forge_state").update({ state: {}, version: 2 }).eq("user_id", aId).select("version");
    expect(overwrite.data).toEqual([]);
    const wipe = await c.from("forge_state").delete().eq("user_id", aId).select("user_id");
    expect(wipe.data ?? []).toEqual([]);
    expect(((await supabaseRemote(a, aId).pull())!.state as CloudState).logs.map((l) => l.id)).toEqual(["secret"]);

    const anon = client();
    const peek = await anon.from("forge_state").select("state");
    expect(peek.error?.code).toBe("42501");
  });

  it("answers sign-up and log-in mistakes in a way the app explains", async () => {
    const a = client();
    await signUp(a, "errors");
    const again = await client().auth.signUp({ email: email("errors"), password: PASSWORD });
    expect(friendlyError(again.error ?? { message: again.data.user?.identities?.length === 0 ? "User already registered" : "" })).toBe(
      "That email already has an account. Log in instead.",
    );
    const wrong = await client().auth.signInWithPassword({ email: email("errors"), password: "not-the-password" });
    expect(friendlyError(wrong.error)).toBe("Wrong email or password.");
    const short = await client().auth.signUp({ email: email("short"), password: "short" });
    expect(friendlyError(short.error)).toMatch(/at least 8 characters/);
  });
});
