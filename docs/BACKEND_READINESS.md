# Current Backend Readiness

This concise page replaces the earlier backend-readiness snapshot, which contained outdated claims about permissions that have since been added. Use [the 16 December 2026 readiness and scalability assessment](./READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md) as the current source of truth.

Current verified snapshot:
- Supabase project is ACTIVE_HEALTHY on PostgreSQL 17.12 in eu-central-1, reporting Nano compute.
- All 13 public application tables report RLS enabled.
- One citizen profile and one admin membership exist; there are no provider organisations, provider memberships, services, requests or appointment tickets.
- No Storage buckets or Edge Functions are configured.
- The database currently denies authenticated SELECT on appointment_tickets.organization_response_notes, appointment_ticket_history.notes and request_status_history.notes.
- CI passed TypeScript, automated tests and production build on branch commit a2900e228654567a126a43b4a51b921886429236.
- Real mailbox, OAuth, cross-tenant API, role workflow, trilingual browser, responsive-device and load tests have not been completed.

No production SQL, migration, provider record, paid upgrade or load test was performed during this review.