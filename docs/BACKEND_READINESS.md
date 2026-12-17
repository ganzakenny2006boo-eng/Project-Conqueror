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
- GitHub Actions run `49962772707` passed the TypeScript check, automated tests and production build: **45 tests passed, 0 failed**. The Vite production build completed. The build still emits a large-chunk warning and the workflow emits a Node.js 20 deprecation warning; neither failed the run.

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

## Follow-up security and bootstrap audit — 17 December 2026

### SECURITY DEFINER function-by-function review

The live database was re-queried after the readiness snapshot above. There are 29 public SECURITY DEFINER functions in total. Supabase flags 28 because authenticated users can execute them; the remaining function, `rls_auto_enable()`, is not executable by authenticated or anonymous users.

All 29 public functions have `search_path=pg_catalog`. Across the 28 flagged functions, the live ACL audit found:
- Anonymous EXECUTE grants: 0.
- PUBLIC EXECUTE grants: 0.
- Functions missing the locked `pg_catalog` search path: 0.
- Authenticated-executable functions: 28.

The 28 flagged functions were individually reviewed against their live definitions. Their authorization gates are:
- **Invitation ownership and lifecycle:** `accept_provider_staff_invitation`, `decline_provider_staff_invitation`, `get_my_provider_staff_invitations`, and `has_my_provider_staff_invitations` bind access to the signed-in user, matching confirmed email, pending invitation and/or expiry. `cancel_provider_staff_invitation`, `create_provider_staff_invitation`, and `get_provider_org_staff_invitations` require an active administrator of the same organisation.
- **Organisation-scoped provider operations:** `get_provider_org_staff` and `save_provider_service` require active organisation-administrator membership. `respond_to_appointment` uses the private organisation-ticket access helper.
- **Referral and consent ownership:** `grant_referral_consent`, `decline_referral_consent`, `decide_appointment_price`, `mark_own_notification_read`, and `withdraw_referral_consent` check the caller's own citizen, consent, or notification record. `get_provider_referral_details` and `private.organization_can_access_ticket` require the matching active provider membership, verified organisation, active consent and permitted referral state.
- **Administrator-only workflow actions:** `create_appointment_ticket`, `send_appointment_to_organization`, and `reopen_rescheduled_referral` require an active permitted administrator role and enforce verified-provider, consent and workflow-state checks. `propose_appointment_price` and `confirm_appointment` require an active super administrator and enforce provider approval, citizen price acceptance, active consent and the provider's exact proposed schedule.
- **Provider application governance:** `submit_provider_application` requires an authenticated applicant and validates role conflicts and required fields. `review_provider_application` and `publish_verified_provider_application` require active authorised reviewers and enforce application status and verification-evidence gates.
- **Scoped read/status helpers:** `get_authorized_appointment_notes` checks active administrator status or same-organisation provider access. `is_active_admin` and `is_allowlisted_admin_identity` return only the caller's own status from trusted Auth metadata, allowlist and membership records.

The private helper functions used by these checks also have locked search paths. The private appointment-notification helper is owner-only; the private organisation-ticket helper checks the caller's organisation membership and active consent. No genuine privilege bypass was identified in this static review. Authenticated EXECUTE was therefore retained for the intended RPC workflows; blanket revocation would break legitimate application functionality. Supabase's 28 warnings remain advisory findings about the SECURITY DEFINER execution model, not 28 confirmed vulnerabilities. This is a source/ACL review, not a substitute for independent penetration testing or live multi-account testing.

### Administrator bootstrap state rechecked

- Both exact allowlist entries remain enabled.
- `lobbyq42@gmail.com` is the only matching Auth user. Its email is confirmed; its administrator membership remains inactive with `must_change_password=true`. Its Auth metadata has `must_change_password=true` and `password_setup_from_invite=false`. The secure setup function therefore requires this account's current password; no password was read, changed or reset.
- `Ganzakenny2006boo@gmail.com` has no matching Auth user or administrator membership.
- The application invitation Edge Function requires an already-active administrator, so it cannot bootstrap the second identity while the existing administrator is inactive. Do not bypass this with direct SQL inserts or public sign-up. After the existing administrator completes the secure password-change flow, the active administrator can use the invitation function. Alternatively, an owner can send an Auth invitation from the Supabase dashboard; the database's Auth-invitation trigger provisions the pending, inactive allowlisted membership and requires password setup before activation.
- No administrator was activated and no invitation was sent during this audit.

### Configuration access boundary

The connected project tools can inspect project health, database state, publishable keys and deployed function source, but do not expose Edge Function secret values or the deployed hosting provider's environment settings. The presence and exact values of `ADMIN_INVITE_REDIRECT_URL` and `PROVIDER_STAFF_INVITE_REDIRECT_URL` remain unverified. The deployed frontend values `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_SUPABASE_ENABLE_LIVE` also remain unverified; the repository's `.env.example` contains blank Supabase placeholders and keeps live mode false. Do not infer deployment configuration from this example file.

All four deployed Edge Functions remain active with JWT verification enabled, and each deployed `index.ts` was re-compared with the branch source during this follow-up; all four matched exactly. No secrets, Auth settings, passwords, users or memberships were changed.

### Live-test gate

Live sign-in, mailbox invitation acceptance and referral/appointment end-to-end tests remain blocked by the lack of an active administrator, absence of provider organisations/memberships/services, and inability to inspect/configure the external redirect and frontend deployment settings through the available project connection. The database remains empty of provider and referral test records. No synthetic provider, citizen or appointment data was created.
