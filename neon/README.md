# Project Conqueror — Neon backend

This directory tracks the Neon-side application backend. The existing project and main branch are reused; no replacement Neon project is created.

## Current resources

- Neon project: `billowing-fog-65005097`
- Branch: `br-holy-butterfly-bgm1plp5` (`main`)
- Database: `project_conqueror`
- Region: `aws-eu-central-1`
- Neon Auth: Managed Better Auth, app name Project Conqueror
- Data API: enabled for the public schema, anonymous role `anonymous`, maximum 1,000 rows, OpenAPI disabled
- Private object bucket: `provider-application-evidence`
- Function: `pcstorage`, source `neon/functions/pcstorage/index.mjs`

## Application schema

The public schema currently contains the citizen, provider, referral, consent, appointment, history, notification, membership, audit, provider-application and language-preference tables. The private schema contains the administrator allowlist, account-security state, provider-evidence metadata and provider-staff invitations.

All 19 application tables have row-level security enabled. Public anonymous reads are limited to verified organisations and active services. Citizen requests, consents, appointments, memberships, notifications and administrative records are not anonymously readable. Appointment internal notes and history notes are not granted through ordinary table reads.

The referral RPCs enforce citizen consent, provider membership, administrator permissions, price decisions and appointment confirmation. Provider evidence is stored in the private bucket; metadata is accessed through authorised database functions.

## Important deployment constraints

- The app must use the public Neon Auth URL and Data API URL; never expose a Postgres connection string or storage credentials in Vite variables.
- The evidence Function uses Neon-injected S3 credentials and the Data API. Its public URL must be configured as `VITE_NEON_EVIDENCE_API_URL`.
- Add the production app origin to Neon Auth trusted origins before changing the production host.
- Google OAuth still uses Neon shared development credentials. Production Google OAuth requires the application's own OAuth client credentials.
- The shared Neon email sender remains `Neon Auth`; production-branded email and clickable recovery links require custom SMTP.
- No citizen, provider, administrator or production records have been migrated or seeded. No provider is marked verified without evidence and approval.
- The current source app still requires a full CI pass and live sign-in/upload/referral journey verification before the Supabase integration can be removed completely.
