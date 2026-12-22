# Authentication Architecture — Project Conqueror

## Runtime identity provider

The runtime authentication provider is **Neon Managed Auth (Better Auth)**. The React application uses `@neon/neon-js/supabase` as a compatibility interface for common auth methods and Neon Data API queries; it does not connect to Supabase Auth.

The client is configured in `src/lib/backendClient.ts` with the public Neon Auth URL and public Data API URL. No Postgres connection string, database password or object-storage credential is exposed to the browser.

## Account and role resolution

Authentication is separate from application authorisation. After sign-in, `AuthContext.resolveUserContext()` resolves the account using database-backed records:

1. An active administrator membership plus an enabled private allowlist entry.
2. An active Support Provider organisation membership.
3. A citizen profile linked to the signed-in Neon Auth user.
4. A pending provider application or staff invitation, where applicable.

A client-side role choice does not grant a role. Provider and administrator access is based on database memberships and authorised functions.

## Supported account flows

- Citizens register and sign in with email and password.
- Support Provider applicants register with email and password, then submit a separate application.
- Provider staff sign in with their own account and explicitly accept an organisation invitation.
- Administrator access requires an authorised allowlist entry and an active `admin_members` record.
- Google OAuth remains on Neon shared development credentials and is not production-ready.

## Password recovery and email

Password recovery uses Neon Auth's clickable reset link. `resetPasswordForEmail` sends a link to `/auth/reset-password?portal=<portal>`; Neon Auth appends a single-use `token` query parameter (or `error=INVALID_TOKEN` when expired). The reset page completes the change with Better Auth `resetPassword({ token, newPassword })` and then asks the user to sign in again. Neon Auth does not support `updateUser({ password })`, so no recovery session or six-digit reset code is used. Signed-in administrators completing password setup use Better Auth `changePassword` with their current password.

Account verification stays on Neon's OTP email-verification mode. A sign-in attempt for an unverified account opens the existing verification-code screen.

Verification and reset emails are sent by Neon Auth. For production delivery, configure custom SMTP in the Neon Console (Auth > Email). Other transactional email (provider staff invitations, administrator invitations, appointment and referral notices) is sent by `server/email.js` through `/api/email/*` when the server-only `SMTP_*`, `EMAIL_FROM`, `APP_PUBLIC_URL`, and `ADMIN_INVITE_ALLOWED_EMAILS` variables are set. Each request must carry the caller's Neon JWT, which is verified against the Neon Auth JWKS. Authorization is checked by database RPCs that run as that caller (`is_active_admin`, `get_provider_org_staff_invitations`). Notification emails contain no private record details. The `/api/email` routes are served only by `server.js` (`npm start`), not by the Vite dev server.

The live Neon Auth configuration currently requires email verification on sign-up and sign-in, using OTP verification. The shared Neon email sender is configured; actual delivery and the complete verification/recovery journeys still need end-to-end testing. Do not treat an email address as verified solely because a user typed it into the registration form. Provider invitation acceptance is matched against the account email.

## Trusted origins

Neon Auth now trusts the published application and local development origins:

- `http://localhost:3000`
- `https://project-conqueror.ai.studio`

These domains were added to the Better Auth redirect allowlist. Localhost access remains enabled for development.

## Security boundaries

- The public Data API exposes only the `public` schema.
- Anonymous reads are limited to verified organisations and active services.
- All 21 application tables have row-level security enabled.
- Private evidence metadata, administrator allowlists, account-security state and provider-staff invitations are kept in the `private` schema.
- The `pcstorage` Neon Function validates upload/list/download requests through authenticated database functions and uses short-lived signed object URLs.
- Internal provider notes and history notes are excluded from ordinary table-level reads.
- Server-side database functions enforce referral consent, provider membership, administrator role, price acceptance and appointment confirmation.

## Migration status

No citizen, provider, administrator or production records have been migrated from the former Supabase project. The legacy Supabase migrations remain in the repository as a historical reference only. The current Neon schema is recorded in `neon/migrations/0001_project_conqueror_baseline.sql`.

The app integration still requires a successful full CI run and live sign-in, password recovery, evidence upload, provider invitation and referral workflow tests before production cutover.
