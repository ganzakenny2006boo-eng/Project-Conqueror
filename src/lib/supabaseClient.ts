import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = import.meta.env ?? {};
const supabaseUrl = (env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
const enableLiveFlag = (env.VITE_SUPABASE_ENABLE_LIVE as string | undefined)?.trim() === 'true';

export const SUPABASE_CONFIG = {
  hasCredentials: Boolean(supabaseUrl && supabaseAnonKey),
  liveFlagRequested: enableLiveFlag,
  isLiveEnabled: enableLiveFlag && Boolean(supabaseUrl && supabaseAnonKey),
} as const;

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!SUPABASE_CONFIG.isLiveEnabled) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
  }

  return cachedClient;
}

export function getLiveDisabledReason(): string {
  return 'This service is temporarily unavailable. Please try again later.';
}
