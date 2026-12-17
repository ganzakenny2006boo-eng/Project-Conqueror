import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type RuntimeSupabaseConfig = {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ENABLE_LIVE?: string | boolean;
};

declare global {
  interface Window {
    __PROJECT_CONQUEROR_CONFIG__?: RuntimeSupabaseConfig;
  }
}

const buildEnv = import.meta.env ?? {};
const runtimeEnv = typeof window !== 'undefined' ? window.__PROJECT_CONQUEROR_CONFIG__ : undefined;
const supabaseUrl = String(runtimeEnv?.VITE_SUPABASE_URL ?? buildEnv.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = String(runtimeEnv?.VITE_SUPABASE_ANON_KEY ?? buildEnv.VITE_SUPABASE_ANON_KEY ?? '').trim();
const enableLiveFlag = String(
  runtimeEnv?.VITE_SUPABASE_ENABLE_LIVE ?? buildEnv.VITE_SUPABASE_ENABLE_LIVE ?? ''
).trim().toLowerCase() === 'true';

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
