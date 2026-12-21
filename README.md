# Project Conqueror — Frontend Application

**Official slogan:** *Connecting Every Citizen, Everywhere.*  
**Country:** Rwanda  
**Purpose:** A mental-health support-access and referral platform connecting citizens with verified Support Providers.

> Project Conqueror is a connection and referral platform. It is not a hospital, clinic, counselling practice or direct medical treatment provider.

## Core architecture

- React 19, TypeScript, Vite and Tailwind CSS v4.
- Neon Managed Auth (Better Auth) for identity and sessions.
- Neon Data API for application data, using the Neon SDK's Supabase-compatible client interface.
- Neon Postgres for application records, role memberships, privacy controls and referral workflows.
- Neon private Object Storage for provider application evidence.
- Neon Function `pcstorage` for authorised private evidence upload and short-lived download links.
- English, Kinyarwanda and French.

The application uses the existing Neon project and the `feature/testing-readiness-auth-privacy` GitHub branch. The `supabase/` directory is retained as a historical source archive only; it is not the live application backend and its migrations must not be replayed against Neon.

## Project structure

```text
/
├── neon.ts                         # Neon infrastructure configuration
├── neon/
│   ├── README.md                   # Neon resource and deployment notes
│   ├── migrations/
│   │   └── 0001_project_conqueror_baseline.sql
│   └── functions/pcstorage/        # Private evidence API source
├── src/
│   ├── context/                    # Auth, language and theme contexts
│   ├── lib/backendClient.ts        # Neon Auth/Data API client and storage adapter
│   ├── services/                   # Typed queries and RPC wrappers
│   ├── pages/                      # Citizen, Support Provider and admin experiences
│   ├── translations/               # English, Kinyarwanda and French
│   └── types/                      # Database row and workflow interfaces
├── docs/                           # Product, privacy, access and readiness documents
└── tests/                          # Contract, access-control and workflow tests
```

## Routes

### Public
- `/` — Mission, referral process, privacy and consent information.
- `/providers` — Verified Support Providers directory.
- `/services` — Active services belonging to verified Support Providers.
- `/apply/provider` — Provider application, status tracking and private evidence upload.
- `/auth`, `/auth/citizen`, `/auth/provider`, `/auth/admin` — Account access and recovery.
- `/privacy`, `/terms`, `/accessibility` — Governance and accessibility information.

### Protected
- `/dashboard` and `/dashboard/citizen` — Citizen dashboard.
- `/portal/provider` — Support Provider workspace.
- `/provider/invitations` — Provider staff invitation review and acceptance.
- `/admin` — Administrator workspace.
- `/admin/provider-applications` — Private application review and separate verification/publication workflow.

Route guards are not a substitute for database permissions. Neon row-level security and authorised database functions enforce access to citizen, provider and administrative records.

## Referral and appointment safeguards

- A referral can be sent to a verified Support Provider only after the citizen gives explicit consent.
- Provider responses and proposed appointment details are recorded.
- An administrator proposes the price in RWF; the citizen must accept or decline it.
- The provider's proposed appointment date, time and location cannot be silently replaced by an administrator.
- Consent withdrawal is checked during sensitive workflow actions.
- Appointment/request history and audit records are retained.
- In-app notifications are implemented; external email/SMS delivery is not yet verified.

## Neon configuration

The public frontend variables are:

- `VITE_NEON_AUTH_URL`
- `VITE_NEON_DATA_API_URL`
- `VITE_NEON_EVIDENCE_API_URL`
- `VITE_NEON_ENABLE_LIVE`

These are public service URLs, not database credentials. Never put a Postgres connection string, password, S3 credential or service secret in a `VITE_` variable or browser bundle.

Production builds now point to Neon through `.env.production`; local development remains disabled by default in `.env.example`. Neon Auth trusts the published app origin and local development origin. The live sign-in, evidence-upload and referral journeys still require end-to-end verification before public cutover. The Neon Auth trusted-origins list includes the published app origin and local development origin.

### Current Neon resources

- Project: `Project Conqueror`
- Database: `project_conqueror`
- Branch: `main`
- Region: Frankfurt (`aws-eu-central-1`)
- Application schema: 17 public tables and 4 private tables, all with RLS enabled.
- Database functions: 40 public/private workflow and access functions, including the administrator-mediated booking RPCs.
- Private evidence bucket: `provider-application-evidence`.
- Evidence Function: `pcstorage`.

See [Neon database contract](./docs/NEON_DATABASE_CONTRACT.md) and [Neon backend notes](./neon/README.md).

## Important current limitations

- No citizen profiles, provider organisations, services, requests or booking offers have been migrated or seeded. The two allowlisted administrator accounts exist but their administrator memberships remain inactive.
- No provider is marked verified without evidence and approval. The citizen directory will remain empty until real provider applications are reviewed and published.
- The existing Supabase user accounts have not been migrated.
- Neon Auth still uses the shared Neon email sender; branded email and production password-recovery links require custom SMTP.
- Google OAuth still uses shared development credentials; production OAuth requires the application's own Google OAuth credentials.
- Neon Auth trusted origins are configured for the published app and local development; live end-to-end tests are still required.
- The current feature branch has passed TypeScript, automated tests, production build and production-server smoke checks. Live sign-in, password recovery, evidence-upload and referral journey tests remain outstanding before production cutover.

## Commands

- `npm run dev` — Start the local development server.
- `npm run lint` — TypeScript check.
- `npm run test` — Automated test suite.
- `npm run build` — Production build.

## Documentation

- [Neon database contract](./docs/NEON_DATABASE_CONTRACT.md)
- [Authentication architecture](./docs/AUTHENTICATION.md)
- [Roles & permissions](./docs/ROLES_AND_PERMISSIONS.md)
- [Backend readiness](./docs/BACKEND_READINESS.md)
- [Readiness & scalability assessment](./docs/READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md)
- [Error-handling strategy](./docs/ERROR_HANDLING_STRATEGY.md)
