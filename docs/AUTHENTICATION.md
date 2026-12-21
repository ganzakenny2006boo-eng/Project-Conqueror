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

The frontend uses the Neon Auth compatibility methods for password recovery and password updates. The Neon Auth project currently uses the shared Neon email sender and OTP verification mode. Branded sender identity and production-ready clickable recovery emails require custom SMTP configuration.

Email verification on sign-up is currently disabled. Do not treat an email address as verified solely because a user typed it into the registration form. Provider invitation acceptance is matched against the account email, and production email verification should be enabled once the verification UX and SMTP provider are configured.

## Trusted origins

Neon Auth currently allows localhost for development, but its trusted-origins list is empty. Before enabling the published application, add:

- `http://localhost:3000`
- `https://project-conqueror.ai.studio`

The connected Neon management action available in this workspace can update the application display name but cannot change trusted origins. This setting must be completed in Neon Auth configuration.

## Security boundaries

- The public Data API exposes only the `public` schema.
- Anonymous reads are limited to verified organisations and active services.
- All 19 application tables have row-level security enabled.
- Private evidence metadata, administrator allowlists, account-security state and provider-staff invitations are kept in the `private` schema.
- The `pcstorage` Neon Function validates upload/list/download requests through authenticated database functions and uses short-lived signed object URLs.
- Internal provider notes and history notes are excluded from ordinary table-level reads.
- Server-side database functions enforce referral consent, provider membership, administrator role, price acceptance and appointment confirmation.

## Migration status

No citizen, provider, administrator or production records have been migrated from the former Supabase project. The legacy Supabase migrations remain in the repository as a historical reference only. The current Neon schema is recorded in `neon/migrations/0001_project_conqueror_baseline.sql`.

The app integration still requires a successful full CI run and live sign-in, password recovery, evidence upload, provider invitation and referral workflow tests before production cutover.
