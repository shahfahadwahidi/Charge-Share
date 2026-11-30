/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://your-project.supabase.co */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon key (public). */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Supabase publishable key (public) — used when VITE_SUPABASE_ANON_KEY is not set. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Google Gemini API key — used for AI features. Never use the service-role key here. */
  readonly VITE_GEMINI_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
