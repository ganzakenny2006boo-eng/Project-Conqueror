// Compatibility exports for older imports while the codebase finishes the Neon rename.
// The underlying client is Neon Auth + Neon Data API; no Supabase credentials are used.
export {
  getBackendClient as getSupabaseClient,
  NEON_CONFIG as SUPABASE_CONFIG,
  getLiveDisabledReason,
} from './backendClient';
