import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isDemo } from './demo';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Without Supabase settings, and always in the demo, the app runs in local mode (IndexedDB only, no sign-in). */
export const hasSupabase = !isDemo && Boolean(url && anonKey);

export const supabase: SupabaseClient | null = hasSupabase
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
