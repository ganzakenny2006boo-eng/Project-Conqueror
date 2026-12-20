# Backend Readiness — Project Conqueror

Last checked: 20 December 2026. Production Supabase project: `kawcbwhqcbzyemjuopcu`.

## Current verified state

- Supabase production project is `ACTIVE_HEALTHY`.
- GitHub Actions migration deployment succeeded on `main`; all 15 repository migration versions are present in production.
- All 15 public application tables have Row Level Security enabled.
- GitHub CI passed TypeScript checks, automated tests, and production build for the latest booking-flow change.
- No critical Supabase security, performance, or health findings were returned by the project issue checks.
- Authenticated users have SELECT grants on `appointment_tickets`, `appointment_ticket_history`, and `request_status_history`; the existing row-level policies restrict which rows each account can see.
- Admin self-read access to `admin_members`, scoped audit-log reads, provider staff lookup, and the main appointment RPC execute privileges are present.

## Appointment/referral workflow implemented in the application

1. A citizen signs in and submits a support request. This remains possible even when the provider directory is empty.
2. An authorised administrator/coordinator selects a verified Support Provider and creates a draft referral ticket.
3. The citizen sees the proposed provider and explicitly grants or declines consent. Granting consent sends the referral; declining prevents sharing.
4. An authorised provider organisation administrator reviews the consented referral and responds.
5. The platform administrator proposes a price in RWF. The citizen accepts or declines it.
6. After price acceptance and provider approval, the provider administrator proposes a date, time, and location.
7. A super administrator confirms the provider's exact proposed schedule. The citizen can track the ticket and history.
8. Citizens can withdraw consent through the transactional `withdraw_referral_consent` RPC, which cancels active referrals, blocks further platform access, and creates notifications/audit history.

The database RPCs enforce role, provider verification, and consent checks. The frontend does not use a service-role key.

## Important operating constraints

- **No Support Provider organisations are registered yet.** This is intentional until discussions, verification, and agreements are completed. The public directory will therefore remain empty, and an administrator cannot create a referral ticket until at least one provider is verified. Citizens can still submit and track support requests.
- The allowlisted super-administrator account is currently inactive because the database requires its initial password to be changed. The app now detects this state and routes the administrator through the deployed `complete-admin-password-setup` Edge Function. After the AI Studio sync, sign in with the current temporary password, set a new password of at least 12 characters, then sign in again. Do not manually set the database membership active.
- The provider application form remains disabled in the public UI until the organisation's provider onboarding and evidence-review process is ready. The backend application/review functions exist.
- Provider appointment responses and scheduling currently require an active `organization_admin` account. Individual doctor/staff referral assignment and online staff invitation UI are not yet part of the launch workflow.
- Notification records can be read; a complete read/unread interaction in every portal has not been confirmed.
- Google OAuth provider configuration, redirect allow-list, and password-recovery email templates must be checked in Supabase Auth.
- The tracked `.env.production` now supplies the production Vite build with the Supabase project URL, the public publishable key, and `VITE_SUPABASE_ENABLE_LIVE=true`. Google AI Studio must sync the latest `main` branch and perform a production build. Keep `service_role` and database passwords out of all frontend variables and browser bundles.

## Remaining launch verification

1. Sync the latest GitHub `main` branch into the existing Google AI Studio project and use a production build so `.env.production` is loaded.
2. Publish the AI Studio build and verify that the app connects to the existing Supabase project.
3. Test actual sign-in and role resolution with the citizen and super-admin accounts, then test with a provider organisation account after one has been formally onboarded.
4. Test the complete appointment path using a controlled test request and a verified test provider before opening the service to the public.
5. Have a fluent Kinyarwanda reviewer check the complete interface and consent wording before public launch.

## Supabase advisory notes

The Supabase project returned no critical findings. Warnings remain for leaked-password protection being disabled, multiple permissive RLS policies, and authenticated access to SECURITY DEFINER RPCs. The workflow RPCs are intentionally callable by signed-in users and perform their own identity/role/consent checks; keep these checks and review the advisory findings before wider launch.
