# Citizen-to-Support-Provider Referral Workflow — Test Plan

**Scope:** Functional testing for the consent-gated referral journey.
**Code branch:** feature/testing-readiness-auth-privacy
**Database status:** The migration below is committed to this branch but has not been applied to any Supabase project.

## Test-only identity and data rules

Run this plan only against an isolated Supabase development branch. Do not create demo providers, citizen requests, tickets, consent records or notifications in production.

Use clearly named test accounts:
- PC TEST ADMIN — active super_admin.
- PC TEST CITIZEN — ordinary citizen account.
- PC TEST PROVIDER ADMIN — organization_admin for a test-only provider.

Use a test-only provider organisation whose name begins TEST ONLY — DO NOT CONTACT. Set its verified flag only in the isolated development database so the real directory remains empty. Add one test-only mental-health support service. Do not reuse a real provider name, contact detail, licence or partnership claim.

## Implemented workflow in the feature branch

1. Citizen signs up or signs in. Existing AuthContext checks admin and provider roles before citizen provisioning.
2. Citizen can browse the verified Support Provider directory and active services, then submit a private support request.
3. An active super admin, coordinator or support officer chooses a verified provider and creates a draft referral ticket.
4. The citizen receives an in-app notification and sees the selected provider and the full consent statement in their preferred language.
5. The citizen must explicitly tick the consent checkbox. Granting consent records the exact provider-specific consent text and timestamp, then sends the referral to the provider. Declining consent closes that draft referral without sharing the request. Withdrawing previously granted consent is handled by a dedicated RPC: it serialises against provider/admin actions, cancels active tickets, blocks further provider access, notifies the parties and writes an audit record.
6. Only the assigned organisation's active organisation administrator can read the consented referral summary and respond. The summary contains the citizen's name, district, request reference, request description and selected service; it does not return the citizen's email or phone.
7. Provider response is recorded; the citizen and authorised administrators receive in-app notifications.
8. An active super admin proposes the RWF price after provider approval. The citizen accepts or declines.
9. The appointment can be confirmed only by an active super admin, after provider approval, citizen price acceptance and active consent. The confirmation date must be in the future and the location non-empty.
10. Status history and audit records are written for the key referral, consent, response, price-decision and confirmation events.

## Required negative API tests

Use separate authenticated sessions and verify that:
- A citizen cannot create a referral ticket or grant consent for another citizen's ticket.
- A citizen cannot call provider referral-summary RPCs.
- A provider administrator cannot read a ticket assigned to another organisation.
- A provider administrator cannot read a ticket before the citizen consents.
- After consent withdrawal, the assigned provider cannot read the ticket, referral summary, or consent-gated notifications, and cannot respond, propose a price or confirm.
- A second concurrent provider/admin action waiting on the consent row fails after a withdrawal commits; if the action obtains the lock first, the withdrawal waits and then cancels the referral.
- An unauthorised citizen cannot withdraw another citizen's consent; a second withdrawal attempt fails without changing records.
- Authenticated clients cannot directly update consent columns; withdrawal must use the audited RPC.
- A provider administrator cannot access internal administrator notes.
- A provider cannot propose prices or confirm appointments.
- An unauthorised or inactive admin cannot reopen a reschedule request.
- A coordinator/support officer cannot propose prices or confirm appointments.
- An auditor cannot create or change referral records.
- A citizen cannot confirm an appointment directly, even after accepting the price.
- A provider response, citizen price decision or confirmation does not expose private notes to the citizen.

## Required end-to-end evidence

For each step, capture the test account role, test ticket code, status before/after, returned RPC result, expected notification recipient and result of the negative access check. Do not capture passwords, OTPs, access tokens or sensitive real-person case details.

Test the same journey with English, Kinyarwanda and French selected. Confirm the consent statement and all in-app notification copy are displayed in the selected language.

## Provider reschedule scenario

1. Provider submits “Reschedule requested”. The ticket moves to Reschedule requested and the request returns to Under review.
2. A permitted admin coordinates revised arrangements with the provider and uses the explicit reopen action.
3. The RPC verifies active admin role, verified provider, active provider administrator and active citizen consent; it returns the ticket to Sent to organization and resets the provider response to Pending.
4. Provider submits a fresh Approved or Rejected response. Only a fresh approval allows price proposal.

## Consent withdrawal and concurrency scenarios

1. Withdraw consent while a referral is still Draft: the ticket is cancelled, the provider receives no referral details, the citizen and admins are notified, and an audit entry is written.
2. Withdraw consent after provider receipt but before provider response: the ticket is cancelled; provider summary, ticket row and provider notification queries return no rows; provider response RPC fails.
3. Race withdrawal against provider response, price proposal, citizen price decision and appointment confirmation using two database sessions. Verify the ticket/consent row locks serialise the operations and no action succeeds after withdrawal commits.
4. Withdraw consent after confirmation: the platform marks the referral ticket Cancelled and notifies citizen, provider and admins. Verify this platform status does not claim that any external clinical appointment or provider-held copy has been physically erased. Refresh the provider session before checking access; information already viewed or copied cannot be recalled by the platform.
5. Verify the provider cannot access any subsequent referral information through REST, RPC, realtime or notification queries after withdrawal.

## Current test blockers

- Production has no provider organisations, services, requests, appointment tickets or consent records. This is intentional; no test data has been inserted there.
- No Supabase development branch exists yet. Creating one currently has a quoted cost of USD $0.01344 per hour. It has not been created because paid infrastructure requires owner approval.
- The migration has not been applied to an isolated database, so the new RPCs have not been executed or integration-tested. They are not available in production.
- No isolated test Auth accounts exist yet. They must be created in the development branch before the role-based API and UI journey can be executed.
- An earlier GitHub Actions run passed TypeScript, repository tests and the production build on an older commit. No Actions run exists for the current branch head because the follow-up commits use [skip ci] to avoid potentially billable runs. Therefore there is no current-head CI result, and CI would not replace authenticated browser or database integration tests.

## Migration

supabase/migrations/20261216090000_complete_referral_workflow.sql

Apply this migration only to the approved isolated development branch during testing. Do not apply it to production until the owner has reviewed the test evidence and separately approved deployment.



## Read-only schema compatibility review

The live Supabase catalog was inspected without changing the database:

- PostgreSQL version: 17.12.
- Every application table and column referenced by the referral migration exists in the current public schema; a catalog comparison returned no missing columns.
- The existing constraints accept the status and role values used by the workflow: request statuses, appointment-ticket statuses, provider responses, price decisions, admin roles, provider membership roles, and in-app notification channel/delivery status.
- Migration ordering in the repository is: the already-applied auth-role migration (`20261216002002`), then the referral workflow migration (`20261216090000`), then the FK-index/RLS-performance migration (`20261217100000`). Production migration history currently lists only the auth-role migration; neither of the latter two has been applied.
- The five pre-existing RPCs being replaced have matching identity argument lists and return types: `send_appointment_to_organization(uuid)`, `respond_to_appointment(uuid,text,text)`, `decide_appointment_price(uuid,text)`, `propose_appointment_price(uuid,numeric,text)`, and `confirm_appointment(uuid,timestamptz,text)`.
- The existing private helper `private.create_appointment_sent_notifications(uuid)` exists, returns integer, has a fixed `pg_catalog` search path, and is not executable by anon/authenticated directly. The existing `private.organization_can_access_ticket(uuid)` helper exists and enforces assigned active provider-admin membership plus active consent.
- RLS is enabled on the workflow tables. The authenticated role cannot select the private provider-response-notes column. Consent withdrawal currently has column-level UPDATE grants only for the two consent flags; the new migration revokes those client grants and routes withdrawal through an audited RPC.
- The migration's additive withdrawal-notification policy uses a private SECURITY DEFINER boolean helper because the ordinary provider ticket policy correctly hides a ticket once consent is withdrawn. The exception is limited to the assigned active provider administrator and the generic withdrawal-notification type.

This is schema compatibility evidence only. The current migration is a patch for the existing Project Conqueror schema, not a standalone bootstrap for an empty PostgreSQL database. It is not evidence that the migration compiles or that RLS, RPCs, API calls, concurrency or browser flows work after deployment.

## Free PostgreSQL execution options reviewed

- Aiven publishes a no-signup PostgreSQL playground that runs in the browser and keeps the temporary database in browser memory. It can execute ordinary PostgreSQL DDL and PL/pgSQL, but it is not connected to this repository or the Supabase project.
- Open-source PGlite is a real PostgreSQL build for browser/Node/Bun and is suitable for isolated unit/CI tests. The repository does not currently include PGlite or a PostgreSQL migration harness, and the current runtime has no installed PGlite package.
- These sandboxes do not reproduce the actual Supabase Auth schema, auth.uid() JWT context, Supabase roles/grants, RLS API behaviour, PostgREST exposure, Realtime or the project's private helper functions unless a complete test harness is built. A successful run there would be a limited SQL execution check, not Supabase integration evidence.
- The connected production database reports PostgreSQL 17.12. No SQL execution test was run during this work. No schema or test data was written to production. No paid Supabase branch/project was created, and GitHub Actions was not triggered.


## Authentication test coverage and configuration gates

These are required tests, not completed tests:

1. **Email registration:** register a new fictional citizen address under a reserved test domain such as `pc-citizen-001@example.invalid`; verify Supabase creates the Auth user and sends the confirmation message. Open the message in the isolated test mail sink, follow the confirmation link, and verify the session and citizen profile are created exactly once.
2. **Unverified login:** attempt login before confirmation; it must be rejected by Supabase Auth and must not create a citizen profile or dashboard session.
3. **Verified login/logout:** log in using the confirmed fictional citizen, verify redirect to `/dashboard/citizen`, refresh the page, log out, and verify protected routes return to login.
4. **Role preservation:** create separate isolated admin and provider test identities through a controlled test-only setup. Verify a Google or email citizen intent cannot overwrite either role or create a duplicate citizen profile.
5. **Password recovery:** request recovery for a known test citizen; verify the configured email contains a six-digit numeric `{{ .Token }}`; reject 5 digits, 7 digits, letters, wrong code, expired code and a code already used; verify resend is disabled for the 60-second UI cooldown and Supabase's server-side rate limit remains authoritative; verify a fresh valid code changes the password and the old password no longer works.
6. **Google OAuth:** only run if the isolated project's Google provider is enabled and has test-only OAuth credentials/redirect URIs. Verify first-time citizen provisioning, repeat login without duplicate profile, logout, and preservation of pre-existing admin/provider roles. If the provider is not configured in the isolated project, mark this test blocked rather than using production OAuth.
7. **Recovery security:** verify a recovery session cannot be obtained by navigating directly to the password-update screen; password update must fail without a verified recovery session.

### Current configuration facts and limits

- The frontend code calls Supabase `signUp`, `signInWithPassword`, `signInWithOAuth({ provider: 'google' })`, `resetPasswordForEmail`, `verifyOtp({ type: 'recovery' })` and `updateUser`. This confirms code paths exist, not that the live Auth service accepts or completes them.
- The recovery UI enforces exactly six numeric digits and starts a 60-second resend cooldown. Supabase's email template must include `{{ .Token }}`; the owner-facing setup instructions are in `docs/AUTH_EMAIL_TEMPLATE.md`. The actual email template, OTP length/expiry settings, delivery provider and rate limits have not been verified through an isolated Auth service.
- Google OAuth is requested by the frontend, but the provider's enabled state, client credentials, callback URI and consent screen cannot be inspected through the available Supabase connector. No OAuth flow was attempted.
- No test email inbox or browser session is connected to this environment. Do not use a real citizen email or production Auth for these tests.

## Environment availability checked for this execution request

- The connected Supabase organization reports the **Free** plan and has exactly one existing project, the live Project Conqueror project.
- Supabase reports **no development branches**. A read-only branch cost quote for this organization is **USD $0.01344 per hour**. Supabase's current documentation says preview branches are not included on Free and branch compute is billed hourly; compute charges are not covered by the spend cap. No branch was created.
- No Aiven, browser automation, Playwright, Puppeteer, Chrome/Computer Use, Codespaces or remote terminal tool is connected in this ChatGPT session. The Aiven browser playground is a real temporary PostgreSQL sandbox, but this environment cannot interact with its browser UI or attach the repository files to it.
- The public site and AI Studio app URLs could not be opened by the available web reader. This is **not** proof that either site is down; it means there is no browser-capable tool here to load the app, interact with forms, inspect network requests or capture screenshots.
- The repository has no `supabase/config.toml`, no Supabase CLI dependency, no local Supabase/Docker configuration and no checked-in complete schema-only baseline. Its package scripts use Bun, but Bun and the repository checkout are not present in the execution runtime.
- No free Supabase-compatible isolated environment was available through the connected tools. No environment was created, no SQL was executed against production, no Auth users were created, no test email was sent, and no browser test was performed.

**Evidence classification for this execution request:** no migration was applied; no SQL execution test was run; no Auth/API integration test was run; no browser test was run. This document records the exact blockers and the required test cases so future evidence can be collected without confusing code inspection with execution.
