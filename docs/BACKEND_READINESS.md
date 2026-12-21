# Backend readiness — historical Supabase inspection and current Neon status

> This document's detailed inspection below is a historical snapshot of the former Supabase backend. The runtime migration is now being carried out on Neon. Do not use the Supabase connection details or replay its migrations as the live application backend.

## Current Neon status (21 December 2026)

- Neon project: `Project Conqueror`
- Database: `project_conqueror`
- Branch: `main` in Frankfurt (`aws-eu-central-1`)
- Managed Auth: provisioned and named Project Conqueror.
- Data API: active for the public schema, with anonymous role `anonymous`, a 1,000-row maximum and OpenAPI disabled.
- Application schema: 17 public and 4 private tables; RLS enabled on all 21.
- Workflow/access functions: 40 public/private functions, including the booking-offer workflow.
- Private provider-evidence bucket: created.
- Evidence Function: `pcstorage`, deployed with source in `neon/functions/pcstorage/index.mjs`.
- Reproducible schema baseline: `neon/migrations/0001_project_conqueror_baseline.sql`.
- No citizen, provider, service, request or booking-offer records have been migrated or seeded. The two allowlisted administrator identities are not active.
- Neon Auth trusted origins include `http://localhost:3000` and `https://project-conqueror.ai.studio`.
- Shared Neon email sender and shared Google OAuth credentials are not production-ready.

The frontend uses the Neon client integration on `feature/testing-readiness-auth-privacy`. GitHub Actions run #426 passed TypeScript, automated tests, production build and production-server smoke test. Live sign-in, password recovery, evidence-upload and referral journeys still need end-to-end verification before production cutover.

---

## Historical Supabase inspection (17 December 2026)

The sections below preserve the earlier Supabase verification record for reference only. Supabase is no longer the target runtime backend.
