# Project Conqueror — Frontend Application

**Official Slogan:** *Connecting Every Citizen, Everywhere.*  
**Country:** Rwanda  
**Purpose:** Digital mental-health support-access and referral platform connecting citizens with verified Support Providers.

> **Important Notice:** Project Conqueror is a connection and referral platform. It is not a hospital, clinic, counselling practice, or direct medical treatment provider.

---

## Core Architecture

- **Framework:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Backend Client:** `@supabase/supabase-js` (public anonymous key only; never expose service-role credentials in frontend code)
- **Live Integration Gate:** Controlled by `VITE_SUPABASE_ENABLE_LIVE`; keep it `false` until the deployed frontend credentials, redirect settings and live integration checks are confirmed.
- **Languages:** English (`en`), Kinyarwanda (`rw`) and French (`fr`)
- **Themes:** Light mode (default) and dark mode with high-contrast accessibility

---

## Project Structure

```text
/
├── .env.example                 # Public frontend placeholders; live mode defaults to false
├── index.html                   # Typography (Fraunces, Public Sans, IBM Plex Mono) & metadata
├── package.json                 # Scripts: dev, build, lint, test
├── docs/                        # Backend contract, auth, RBAC, readiness, and error strategy docs
├── src/
│   ├── App.tsx                  # Route shell & guarded portals
│   ├── components/              # Header, Footer, BrandMark, RouteGuard, notices and shared UI
│   ├── context/                 # AuthContext, LanguageContext, ThemeContext
│   ├── lib/                     # Backend contract and safely gated Supabase client
│   ├── pages/                   # Public pages, provider application, and citizen/provider/admin portals
│   ├── routes/                  # RouterContext (SPA history routing)
│   ├── services/                # Typed Supabase queries and RPC wrappers
│   ├── translations/            # English, Kinyarwanda and French dictionaries
│   └── types/                   # Database row and RPC interfaces
└── tests/                       # Contract, access-control, workflow and translation tests
```

---

## Routes

### Public Routes
- `/` — Mission, referral process, privacy and consent information
- `/providers` — Unified Support Providers directory; only verified organisations are public
- `/services` — Active services belonging to verified Support Providers
- `/apply/provider` — Authenticated Support Provider application, status tracking and private evidence upload
- `/auth` and `/auth/citizen` — Citizen sign-in, registration and password recovery
- `/auth/provider` — Support Provider sign-in
- `/auth/admin` — Administrator sign-in
- `/privacy`, `/terms`, `/accessibility` — Governance and accessibility information

### Protected Routes
- `/dashboard` and `/dashboard/citizen` — Citizen dashboard, protected by citizen account and profile checks
- `/portal/provider` — Unified Support Provider portal, protected by active organisation membership
- `/provider/invitations` — Provider staff invitation review and acceptance
- `/admin` — Administrator dashboard, protected by active authorised administrator membership
- `/admin/provider-applications` — Private Support Provider application review and separate verification/publication workflow

Database Row Level Security and server-side RPC authorisation remain mandatory; route guards are not a substitute for backend permissions.

## Referral and Appointment Safeguards

- A referral is sent to a verified Support Provider only after the citizen gives explicit consent.
- The administrator may propose a price, but the citizen must explicitly accept it.
- After provider approval and citizen price acceptance, the provider's active organisation administrator proposes the future appointment date, time and location.
- A Super Administrator can confirm only the exact schedule proposed by the provider; the administrator cannot substitute a different date or location.
- Consent withdrawal is checked and locked during sensitive workflow actions. Appointment and request status changes are recorded in history and audit records.
- Current general workflow notifications are in-app; external email/SMS delivery is not yet verified.

---

## Supabase Configuration

Frontend variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_ENABLE_LIVE`

Keep the service-role key exclusively in trusted server-side configuration. Never put it in a `VITE_` variable, browser bundle or source commit.

The checked-in `.env.example` intentionally contains blank Supabase credentials and sets live mode to `false`. The deployed frontend environment must be configured separately and verified before live mode is enabled.

The existing Supabase project currently contains fourteen public application tables with RLS enabled, a private provider-evidence storage bucket and four JWT-protected Edge Functions. See [Current Backend Readiness](./docs/BACKEND_READINESS.md) for the dated live verification snapshot and outstanding configuration items.

---

## Local Commands

- `npm run dev` — Start the local development server
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run test` — Run the automated test suite
- `npm run build` — Build the production bundle

---

## Documentation

- [Database Contract](./docs/DATABASE_CONTRACT.md)
- [Authentication Architecture](./docs/AUTHENTICATION.md)
- [Roles & Permissions](./docs/ROLES_AND_PERMISSIONS.md)
- [Backend Readiness](./docs/BACKEND_READINESS.md)
- [Readiness & Scalability Assessment](./docs/READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md)
- [Error-Handling Strategy](./docs/ERROR_HANDLING_STRATEGY.md)
