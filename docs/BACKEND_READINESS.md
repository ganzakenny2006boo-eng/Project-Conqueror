# Current Backend Readiness — 17 December 2026

This page records the latest live inspection of the existing Supabase project and the existing GitHub development branch. It supersedes older readiness snapshots where they conflict with the facts below.

## Source and verification point

- Repository: `ganzakenny2006boo-eng/Project-Conqueror`
- Branch: `feature/testing-readiness-auth-privacy`
- Inspected branch head: `6fe95046c54b30dc51811ef19ef35ea10b1e9723`
- Supabase project: `kawcbwhqcbzyemjuopcu` (ACTIVE_HEALTHY; PostgreSQL 17)
- GitHub Actions run: `49953184455` (completed successfully on the inspected commit)

## Database

- Ten migrations are recorded as applied in Supabase.
- Fourteen public application tables were inspected; all fourteen have Row Level Security enabled.
- The current database includes the provider application workflow, private provider evidence handling, provider service management, two-identity administrator allowlist, staff invitations, referral consent, price decisions and appointment workflow.
- Live record counts at inspection: 0 organisations, 0 provider applications, 0 provider memberships, 0 services, 0 requests and 0 appointment tickets. One citizen profile and one administrator membership exist.
- No demonstration provider or citizen workflow records were inserted during this inspection.

## Storage and Edge Functions

- The `provider-application-evidence` bucket exists and is private. Its configured maximum file size is 10 MiB; permitted MIME types are PDF, JPEG and PNG.
- Storage policies restrict uploads and applicant access to the applicant's own pending application; active authorised reviewers can read evidence. Applicant deletion is limited to their own pending application.
- Four Edge Functions are active and require JWT verification:
  - `complete-admin-password-setup`
  - `invite-allowlisted-admin`
  - `invite-provider-staff`
  - `complete-provider-staff-password-setup`
- Each deployed `index.ts` was compared with the corresponding file on the inspected GitHub branch; all four matched exactly. No redeployment was necessary.

## Administrator state

- The private allowlist contains the two configured identities: `Ganzakenny2006boo@gmail.com` and `lobbyq42@gmail.com`.
- Only `lobbyq42@gmail.com` currently has an Auth user and an `admin_members` row. That membership is inactive and requires initial password setup. The account's email is confirmed.
- No password was changed and no administrator was activated during this inspection.
- The other allowlisted identity does not currently have a matching Supabase Auth user in the inspected project.

## Security findings

- All fourteen public tables have RLS enabled. The inspected table grants do not show anonymous access to private application tables; anonymous SELECT is granted only for the public organisation and service directory tables, which are additionally constrained by RLS.
- The evidence bucket is private.
- Supabase reports 27 warnings for authenticated execution of public `SECURITY DEFINER` functions. The inspected inventory shows a fixed `search_path=pg_catalog` on those functions and no anonymous EXECUTE grants. These warnings remain visible and require continued function-by-function review; no blanket permission revocation was performed.
- Leaked-password protection is disabled. Supabase's current password-security documentation states that this feature is available on the Pro plan and above. It is therefore unavailable on the project's current Free plan; no upgrade or charge was made.

## Application and automated checks

- The application source includes the authenticated Support Provider application form, private evidence upload flow, applicant status view and separate administrator review/publication flow.
- The public directory correctly has no provider records to display at present.
- English, Kinyarwanda and French translation dictionaries and automated translation checks are present.
- GitHub Actions ran the TypeScript check, automated test suite and production build on the inspected commit: 43 tests passed, 0 failed; TypeScript check passed; Vite production build completed. The build emitted a large-chunk warning and the workflow emitted a Node.js 20 deprecation warning; neither failed the run.

## Not yet verified / required before production use

- The two Edge Function redirect secrets, `ADMIN_INVITE_REDIRECT_URL` and `PROVIDER_STAFF_INVITE_REDIRECT_URL`, were not readable or configurable through the available project connection. Their presence and values remain unverified. They must point to the actual application origin plus `/auth/citizen`.
- The actual deployed frontend environment values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_ENABLE_LIVE`) were not readable through the available connection. The checked-in `.env.example` remains intentionally blank for credentials and sets live mode to `false`.
- No live browser or authenticated API test was available in this inspection. Citizen sign-up/login, administrator setup, provider invitation acceptance, provider application submission, consent, referrals, price decisions, rescheduling, appointment confirmation and notification delivery therefore remain unverified end to end.
- There are no registered provider organisations or provider accounts with which to exercise provider-side workflows.
- Responsive browser/device checks and real mailbox/OAuth callback checks remain outstanding.
- Leaked-password protection cannot be enabled on the current Free plan without a plan change; no plan change is authorised.

## Change record

No database migrations were reapplied, no Edge Functions redeployed, no secrets or Auth settings changed, no passwords or memberships changed, no production records created, and no changes were made to `main`, PR #2, deployment or Google AI Studio during this inspection.
