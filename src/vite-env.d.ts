/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Forge's Supabase project. Leave unset for a build without accounts. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public anon key (safe in the app; row-level security guards the data). Never the service key. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
