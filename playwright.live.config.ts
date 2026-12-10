import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * The app against a real Supabase project instead of the in-memory fake:
 *   LIVE_SUPABASE_URL=https://xyz.supabase.co LIVE_SUPABASE_ANON_KEY=... npm run test:live
 */
const url = process.env.LIVE_SUPABASE_URL;
const key = process.env.LIVE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("Set LIVE_SUPABASE_URL and LIVE_SUPABASE_ANON_KEY to run the live tests.");

export default defineConfig({
  ...base,
  testDir: "./tests/live",
  use: { ...base.use, baseURL: "http://localhost:5182" },
  webServer: {
    command: "npx vite --port 5182 --strictPort",
    url: "http://localhost:5182",
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key },
  },
});
