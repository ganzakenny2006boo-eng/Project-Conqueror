# Backend readiness — historical Supabase inspection and current Neon status

> This document's detailed inspection below is a historical snapshot of the former Supabase backend. The runtime migration is now being carried out on Neon. Do not use the Supabase connection details or replay its migrations as the live application backend.

## Current Neon status (21 December 2026)

- Neon project: `Project Conqueror`
- Database: `project_conqueror`
- Branch: `main` in Frankfurt (`aws-eu-central-1`)
- Managed Auth: provisioned and named Project Conqueror.
- Data API: active for the public schema, with anonymous role `anonymous`, a 1,000-row maximum and OpenAPI disabled.
- Application schema: 15 public and 4 private tables; RLS enabled on all 19.
- Workflow/access functions: 37 public/private functions.
- Private provider-evidence bucket: created.
- Evidence Function: `pcstorage`, deployed with source in `neon/functions/pcstorage/index.mjs`.
- Reproducible schema baseline: `neon/migrations/0001_project_conqueror_baseline.sql`.
- No user or production data has been migrated or seeded.
- Neon Auth trusted origins are not yet configured for the published application.
- Shared Neon email sender and shared Google OAuth credentials are not production-ready.

The frontend has been switched to the Neon client integration on `feature/testing-readiness-auth-privacy`. The full CI suite and live sign-in, evidence-upload and referral journeys still need to pass before production cutover.

---

## Historical Supabase inspection (17 December 2026)

The sections below preserve the earlier Supabase verification record for reference only. Supabase is no longer the target runtime backend.
