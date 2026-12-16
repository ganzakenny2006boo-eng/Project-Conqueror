# Project Conqueror — Frontend Application

**Official Slogan:** *Connecting Every Citizen, Everywhere.*  
**Country:** Rwanda  
**Purpose:** Digital mental-health support-access and referral platform connecting citizens with verified Support Providers.

> **Important Notice:** Project Conqueror is a connection and referral platform. It is not a hospital, clinic, counselling practice, or direct medical treatment provider.

---

## Core Architecture

- **Framework:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Backend Client:** `@supabase/supabase-js` (anon key only; zero service-role secrets in frontend)
- **Live Integration Gate:** Controlled by `VITE_SUPABASE_ENABLE_LIVE` (kept `"false"` until pre-live backend items are approved and enabled)
- **Languages:** Full trilingual support across **English (`en`)**, **Kinyarwanda (`rw`)**, and **French (`fr`)**
- **Themes:** Light mode (default) and dark mode with high-contrast accessibility

---

## Project Structure

```text
/
├── .env.example                 # Environment variable placeholders (VITE_SUPABASE_ENABLE_LIVE="false")
├── index.html                   # Typography (Fraunces, Public Sans, IBM Plex Mono) & metadata
├── package.json                 # Scripts: dev, build, lint, test
├── docs/                        # Backend contract, auth, RBAC, readiness, and error strategy docs
│   ├── AUTHENTICATION.md
│   ├── BACKEND_READINESS.md
│   ├── DATABASE_CONTRACT.md
│   ├── ERROR_HANDLING_STRATEGY.md
│   └── ROLES_AND_PERMISSIONS.md
├── src/
│   ├── App.tsx                  # Route shell & guarded portals
│   ├── components/              # Header, Footer, BrandMark, RouteGuard, BackendNotice, EmptyState, StatusText
│   ├── context/                 # AuthContext, LanguageContext, ThemeContext
│   ├── lib/
│   │   ├── backendMap.ts        # Exact RPC specifications & known backend readiness gaps
│   │   └── supabaseClient.ts    # Safe client initialization gated by VITE_SUPABASE_ENABLE_LIVE
│   ├── pages/                   # Home, Providers, Services, ProviderApply, Auth, Legal, Citizen/Provider/Admin portals
│   ├── routes/                  # RouterContext (SPA history routing)
│   ├── services/                # supabaseService.ts (strictly typed queries & RPC wrappers)
│   ├── translations/            # Complete trilingual dictionaries (en, rw, fr) & error mappers
│   └── types/                   # database.ts (exact 13-table & RPC TypeScript interfaces)
└── tests/                       # Automated contract, access-control, and copy/i18n tests
```

---

## Routes

### Public Routes
- `/` — Mission, how the referral workflow works, privacy & consent guarantees, guidance
- `/providers` — Unified Support Providers directory (`organizations` where `verified = true`)
- `/services` — Active public services (`services` where `active = true` and `organizations.verified = true`)
- `/apply/provider` — Provider eligibility and preview (online submission disabled until backend table exists)
- `/auth` & `/auth/citizen` — Citizen sign-in, password recovery, and Google login
- `/auth/provider` — Support Provider sign-in entry point
- `/auth/admin` — Administrator sign-in entry point
- `/privacy`, `/terms`, `/accessibility` — Governance and accessibility documents

### Protected Routes (`RouteGuard`)
- `/dashboard` & `/dashboard/citizen` — Private Citizen Dashboard (`citizen` profile required; appointment reads/actions require `appointment_tickets` `SELECT` permissions in Supabase)
- `/portal/provider` — Unified Support Provider Portal (`organization_members` active membership required; referral/appointment reads/actions require `appointment_tickets` `SELECT` permissions in Supabase)
- `/admin` — Platform Administration Dashboard (`is_active_admin()` + verified `admin_role` fail-closed; currently blocked at runtime until `admin_members` role-read permissions or a role-lookup RPC are added in Supabase)

---

## Environment Setup & Commands

1. Keep `.env.example` values intact (`VITE_SUPABASE_ENABLE_LIVE="false"` during pre-live verification).
2. Never place a Supabase `service_role` key in client code or `VITE_` variables.
3. Available scripts:
   - `npm run dev` — Start local development server on port 3000
   - `npm run lint` — Run TypeScript type check (`tsc --noEmit`)
   - `npm run build` — Build production bundle with Vite
   - `npm test` — Run contract, access-control, and trilingual translation tests

---

## Documentation Index

- [Database Contract (`docs/DATABASE_CONTRACT.md`)](./docs/DATABASE_CONTRACT.md)
- [Authentication Architecture (`docs/AUTHENTICATION.md`)](./docs/AUTHENTICATION.md)
- [Roles & Permissions (`docs/ROLES_AND_PERMISSIONS.md`)](./docs/ROLES_AND_PERMISSIONS.md)
- [Backend Readiness & Required Work (`docs/BACKEND_READINESS.md`)](./docs/BACKEND_READINESS.md)
- [Current Readiness & Scalability Assessment (`docs/READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md`)](./docs/READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md)
- [Error-Handling Strategy (`docs/ERROR_HANDLING_STRATEGY.md`)](./docs/ERROR_HANDLING_STRATEGY.md)
