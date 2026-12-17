# Current Backend Readiness — 17 December 2026

This page records the latest live inspection of the existing Supabase project and the existing GitHub development branch. It supersedes older readiness snapshots where they conflict with the facts below.

## Source and verification point

- Repository: `ganzakenny2006boo-eng/Project-Conqueror`
- Branch: `feature/testing-readiness-auth-privacy`
- Application source commit tested by CI: `47a649f7816bb6ff85e85e1f5362ea6ff0822127`
- Supabase project: `kawcbwhqcbzyemjuopcu` (ACTIVE_HEALTHY; PostgreSQL 17)
- GitHub Actions run: `49963145328` (completed successfully on the tested application source commit)

## Database

- Eleven migrations are recorded as applied in Supabase. The additional `provider_appointment_scheduling` migration adds a provider-owned future date/time and location proposal before final administrator confirmation.
- Fourteen public application tables were inspected; all fourteen have Row Level Security enabled.
- The current database includes provider applications, private provider evidence, provider service management, the two-identity administrator allowlist, provider staff invitations, consent-gated referrals, citizen price decisions, provider scheduling and final appointment confirmation.
- Live record counts at inspection: 0 organisations, 0 provider applications, 0 provider memberships, 0 services, 0 requests and 0 appointment tickets. One citizen profile and one administrator membership exist.
- No demonstration provider or citizen workflow records were inserted.

## Storage and Edge Functions

- The `provider-application-evidence` bucket exists and is private. Its configured maximum file size is 10 MiB; permitted MIME types are PDF, JPEG and PNG.
- Storage policies restrict uploads and applicant access to the applicant's own pending application; active authorised reviewers can read evidence. Applicant deletion is limited to their own pending application.
- Four Edge Functions are active and require JWT verification:
  - `complete-admin-password-setup`
  - `invite-allowlisted-admin`
  - `invite-provider-staff`
  - `complete-provider-staff-password-setup`
- Each deployed `index.ts` was compared with the corresponding file on the development branch; all four matched exactly. No redeployment was necessary.
- The new `schedule_appointment(uuid, timestamptz, text)` RPC is active for authenticated users only. Its server-side checks require an active organisation administrator, a verified organisation, provider approval, citizen price acceptance, active citizen consent, a future date/time and a non-empty location. Anonymous EXECUTE is revoked.
- `confirm_appointment` now confirms only the exact future date/time and location already proposed by the Support Provider; the administrator cannot replace the proposal.

## Administrator state

- The private allowlist contains the two configured identities: `Ganzakenny2006boo@gmail.com` and `lobbyq42@gmail.com`.
- Only `lobbyq42@gmail.com` currently has an Auth user and an `admin_members` row. That membership is inactive and requires initial password setup. The account's email is confirmed.
- No password was changed and no administrator was activated.
- The other allowlisted identity does not currently have a matching Supabase Auth user.

## Security findings and checks

- All fourteen public tables have RLS enabled. Anonymous SELECT is granted only for the public organisation and service directory tables, which are further constrained by RLS. No anonymous table grants were found for private application tables.
- A simulated anonymous SQL role could not read private provider applications; the public directory returned zero rows because no verified organisations or active services exist.
- A simulated citizen subject could read its own citizen profile and could not read provider applications or administrator memberships.
- A simulated inactive administrator could read only its own membership row; `is_active_admin()` returned false and no audit rows were visible.
- The provider evidence bucket is private.
- Supabase reports 28 warnings for authenticated execution of public `SECURITY DEFINER` functions. The inspected inventory shows `search_path=pg_catalog` and no anonymous EXECUTE grants for the exposed functions. The warnings remain visible and still require continued function-by-function review; no blanket permission revocation was performed.
- Leaked-password protection is disabled. Supabase's current password-security documentation states that this feature is available on the Pro plan and above, so it is unavailable on the project's current Free plan. No upgrade or charge was made.

## Application and automated checks

- The application includes authenticated Support Provider applications, private evidence uploads, applicant status tracking, administrator review and separate verification/publication.
- Provider organisation administrators can now propose a future appointment date/time and location after provider approval and citizen price acceptance. The final administrator action confirms that exact proposal.
- Appointment/referral and scheduling notifications are stored as in-app notifications. External email/SMS delivery for general notifications has not been configured or verified.
- English, Kinyarwanda and French translations cover the new provider scheduling form and its notification.
- GitHub Actions run `49962772707` passed the TypeScript check, automated tests and production build: **44 tests passed, 0 failed**. The Vite production build completed. The build still emits a large-chunk warning and the workflow emits a Node.js 20 deprecation warning; neither failed the run.

## Not yet verified / required before production use

- The two Edge Function redirect secrets, `ADMIN_INVITE_REDIRECT_URL` and `PROVIDER_STAFF_INVITE_REDIRECT_URL`, were not readable or configurable through the available project connection. Their presence and values remain unverified. They must point to the actual application origin plus `/auth/citizen`.
- The actual deployed frontend environment values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_ENABLE_LIVE`) were not readable through the available connection. The checked-in `.env.example` remains intentionally blank for credentials and sets live mode to `false`.
- No live browser or authenticated API test was available. Citizen sign-up/login, administrator setup, provider invitation acceptance, provider application submission, consent, referrals, price decisions, provider schedule submission, appointment confirmation and notification delivery therefore remain unverified end to end.
- There are no registered provider organisations or provider accounts with which to exercise provider-side workflows.
- Responsive browser/device checks and real mailbox/OAuth callback checks remain outstanding.
- Referral access is currently organisation-scoped; individual doctor/staff case assignment is not implemented. Do not assume clinician-specific assignment until a separate assignment model and RLS are added.
- The current reschedule workflow is available before final appointment confirmation and requires a fresh provider response after administrator reopening. A separate post-confirmation rescheduling process is not implemented.
- General workflow notifications are in-app only; external email/SMS delivery is not configured or verified.
- Leaked-password protection cannot be enabled on the current Free plan without a plan change; no plan change is authorised.

## Change record

One new, focused provider-scheduling migration was applied. Existing migrations were not reapplied. No Edge Functions were redeployed, no secrets or Auth settings changed, no passwords or memberships changed, and no production records were created. No changes were made to `main`, PR #2, deployment or Google AI Studio.
