import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

/**
 * Supabase client for ChargeShare.
 *
 * Reads two public, browser-safe settings:
 *   VITE_SUPABASE_URL        — the project URL (https://xxxx.supabase.co)
 *   VITE_SUPABASE_ANON_KEY   — the anon / publishable key
 *                              (VITE_SUPABASE_PUBLISHABLE_KEY is accepted too)
 *
 * When they are missing the client is `null` and the app runs in Demo Mode
 * (see `src/services/dataService.ts`). Never put the service-role key here:
 * anything prefixed with VITE_ is shipped to every visitor's browser.
 */

export type ChargeShareSupabaseClient = SupabaseClient<Database>;

function read(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

const url = read(import.meta.env.VITE_SUPABASE_URL);
const key = read(import.meta.env.VITE_SUPABASE_ANON_KEY) || read(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

function findProblem(): string | null {
  if (!url && !key) return null; // Nothing set: plain Demo Mode, not a mistake.
  if (!url) return 'VITE_SUPABASE_URL is missing.';
  if (!key) return 'VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) is missing.';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('bad protocol');
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL. It should look like https://your-project.supabase.co';
  }
  return null;
}

/**
 * Set when the Supabase settings are only partly filled in or malformed.
 * The app still runs (in Demo Mode), and the header indicator shows this text.
 */
export const supabaseConfigProblem: string | null = findProblem();

/** True when both settings are present and usable. */
export const isSupabaseConfigured: boolean = Boolean(url && key) && supabaseConfigProblem === null;

if (supabaseConfigProblem) {
  console.warn(`[ChargeShare] Supabase is not connected: ${supabaseConfigProblem} Running in Demo Mode.`);
}

/** The shared client, or `null` in Demo Mode. */
export const supabase: ChargeShareSupabaseClient | null = isSupabaseConfigured
  ? createClient<Database>(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
