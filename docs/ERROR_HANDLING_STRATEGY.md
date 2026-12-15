# Error-Handling Strategy — Project Conqueror

Project Conqueror enforces strict separation between **internal backend error classification** and **public-facing user communication**.

---

## 1. Guiding Principles

1. **Zero Technical Exposure to Ordinary Users:**  
   Citizens, Support Providers, Administrators, and public visitors never see SQL error codes, PostgreSQL constraint messages, table/column names (`appointment_tickets`, `admin_members`, etc.), RLS/RPC jargon, environment variable names (`VITE_SUPABASE_*`), or raw JavaScript stack traces.
2. **Never Fake Success:**  
   When an operation is blocked by disabled live mode, missing permissions, or network failure, the UI never claims data was saved or submitted.
3. **Fail Closed on Authorisation:**  
   Authentication and role resolution errors never fall back to permissive states or guest-admin dashboards.

---

## 2. Implementation Layers

1. **Client Gate (`src/lib/supabaseClient.ts`):**
   - When `VITE_SUPABASE_ENABLE_LIVE !== 'true'` or config is missing, `getSupabaseClient()` returns `null` and `getLiveDisabledReason()` returns a calm human-friendly message (`"This service is temporarily unavailable. Please try again later."`).
2. **Service Layer (`src/services/supabaseService.ts`):**
   - Every query and RPC call returns `ServiceResult<T>` (`{ data, error: SafeServiceError | null, liveDisabled?: boolean }`).
   - `classifySupabaseError()` maps raw PostgREST/PostgreSQL errors strictly into three safe enum codes:
     - `'live_disabled'`
     - `'permission_denied'` (PostgreSQL `42501`, PostgREST `PGRST301`, RLS/authorization failures)
     - `'unavailable'` (all other transient or server errors)
   - Raw `error.message` strings from Supabase are **never** propagated to React state.
3. **Presentation Mapping (`src/translations/index.ts`):**
   - `formatServiceError(error, t)` translates `SafeServiceError` into localized English, Kinyarwanda, or French user copy (`t.common.liveDisabledNotice`, `t.common.permissionDeniedError`, `t.common.requestFailedError`).
   - `mapAuthError(err, t)` translates Supabase Auth errors (`invalid_credentials`, `email_not_confirmed`, rate limits, expired/invalid OTP) into polite localized auth messages (`t.auth.errors.*`).
4. **UI Components (`src/components/ErrorBanner`, `BackendNotice`, `EmptyState`):**
   - Render accessible `role="alert"` banners, clear empty states, and safe navigation paths back to authorised screens.
