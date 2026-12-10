import type { SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Accounts exist only in builds given a Supabase project; without one the app works exactly as before. */
export const isCloudConfigured = Boolean(url && anonKey);

/** Where the login is kept on the phone (separate from progress, which stays under forge:state:v1). */
export const AUTH_STORAGE_KEY = "forge:auth";

let client: Promise<SupabaseClient> | null = null;

/** The Supabase client, loaded on first use so the first screen never waits for it. Null without a project. */
export function getSupabase(): Promise<SupabaseClient> | null {
  if (!url || !anonKey) return null;
  client ??= import("@supabase/supabase-js").then(
    ({ createClient }) =>
      createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: AUTH_STORAGE_KEY },
      }),
    (e: unknown) => {
      client = null;
      throw e;
    },
  );
  return client;
}
