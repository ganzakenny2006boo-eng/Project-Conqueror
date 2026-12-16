# Project Conqueror — Current Readiness and Scalability Assessment

Reviewed: 16 December 2026

## Executive decision

The current application is a pre-launch foundation. It is not yet demonstrated or configured to safely serve 2 million registered users, and it is nowhere near proven for 2 million simultaneous active users. The architecture can evolve toward that target, but security, capacity, reliability, operational and cost work is required first.

This assessment is read-only. No production SQL, migration, provider record, test data, paid upgrade or load test was created or initiated.

## 1. Current infrastructure snapshot

- Supabase project: kawcbwhqcbzyemjuopcu
- Region: eu-central-1 (Frankfurt)
- PostgreSQL: 17.12
- Project status: ACTIVE_HEALTHY
- Compute reported: Nano
- 13 application tables in public; all report RLS enabled.
- Current row counts: 1 citizen profile, 1 admin membership, 0 organisations, 0 services, 0 requests, 0 appointment tickets and 0 provider memberships.
- No Storage buckets are configured.
- No Supabase Edge Functions are deployed.
- The application is React 19 + TypeScript + Vite and uses Supabase JS from the browser.
- The exact published Google AI Studio / Cloud Run service configuration was not visible for this review.
- The repository's .env.example keeps live integration disabled by default. The deployed environment's actual variables were not visible.

## 2. What citizens and public visitors see

Public routes include the homepage, verified Support Provider directory, active service directory, privacy/terms/accessibility pages, authentication entry points and provider-application information. The directories query only verified organisations and active services belonging to verified organisations. They should currently show empty states because no real providers or services have been registered. No fake provider records were added.

The citizen dashboard requires an authenticated citizen profile linked to the signed-in user. It includes the citizen's own profile, support requests, request history, consent records, notifications, provider/service discovery, appointment tickets, appointment history, tracking and price-decision controls.

The current database has no requests, consent records or appointment tickets, so these workflows cannot be demonstrated end-to-end with real data. Consent records can be read and the withdrawal path is wired, but a complete consent-grant and referral journey still needs a real workflow test. Public provider applications are informational only; submission and review are not implemented.

## 3. What Support Providers see

All hospitals, clinics, NGOs, doctors, psychologists, psychiatrists and counsellors use one unified Support Provider portal. Entry requires an active organization_members membership.

The portal loads the provider's organisation profile, services, organisation-scoped appointment tickets, account notifications and (for an organization_admin) a staff list via a scoped RPC. Only an organization_admin can respond to a referral/appointment. Doctor and staff roles are read-only.

Limitations: there is no individual doctor/staff ticket assignment; no organisation profile/service editing; no staff invitations; no completed multi-organisation switcher; and no provider-facing minimum-necessary case summary/contact workflow. The current ticket view contains identifiers and appointment details, but does not give the provider a complete citizen contact/case summary. This must be designed around specific consent and minimum necessary disclosure before real referrals are sent. There are no provider accounts or organisations today, so live provider testing is not possible.

## 4. What administrators see

The administrator portal checks both active admin status and the exact admin role. Current role boundaries are:
- super_admin: oversight, provider/service visibility, audit-log visibility, price proposal and appointment confirmation.
- coordinator and support_officer: request/appointment coordination and sending a prepared appointment to a verified provider.
- auditor: read-only oversight and audit views; no mutation controls.

The database has an authenticated self-read policy for an administrator's own active membership. Sensitive appointment functions enforce their role and ownership checks on the database side.

Incomplete areas: no dedicated citizen-management directory/profile workflow; provider verification and approval controls are not complete; no draft appointment creation form; no staff invitation system; and no internal staff messaging module. Audit-log viewing exists, but complete event coverage and tamper resistance have not been verified.

## 5. Privacy and security checks

All 13 public application tables report RLS enabled. Read-only privilege checks returned false for authenticated SELECT on:
- appointment_tickets.organization_response_notes
- appointment_ticket_history.notes
- request_status_history.notes

The anonymous role also cannot SELECT appointment_tickets.organization_response_notes. The citizen frontend omits these fields. This means the current database column grants—not just frontend hiding—block these note columns. The internal notes RPC performs role checks before returning permitted notes.

Supabase's security linter reports leaked-password protection disabled. It also flags eight SECURITY DEFINER functions executable by authenticated users. That warning is not automatically proof of a vulnerability: the business functions must be reviewed individually because several are required for the current workflow. The reviewed functions use a restricted search_path and caller/role/ownership checks, but adversarial API tests are still required. The RLS performance linter reports eight policies with per-row auth-function evaluation and six tables with multiple permissive SELECT policies. These are optimisation warnings, not proof of data leakage.

There is no staff-messaging table or messaging UI in the current 13-table schema. Account notifications are not a substitute for confidential staff communications.

## 6. What is working and what is not

Latest completed CI for branch commit 8d759f6e15a1c4ebce1034af27aa72c0ddf8ab3f passed TypeScript, automated tests and the Vite production build. The tests include checks for tablet navigation breakpoints and production-bundled homepage images. Run: https://github.com/ganzakenny2006boo-eng/Project-Conqueror/actions/runs/49695608808

Read-only Supabase checks confirmed project health, RLS status, current policies, selected grants, no provider/service/request/ticket records, and denial of SELECT on the three internal-note columns.

Not yet tested: live citizen/provider/admin browser sessions; citizen A versus citizen B API isolation; provider A versus provider B isolation; real email signup and confirmation; real Google OAuth; real password-reset email/expiry/reuse; the complete referral lifecycle; manual Kinyarwanda/English/French review; accessibility; and desktop/mobile visual testing. CI tests are not a substitute for these end-to-end checks.

## 7. Two million users: realistic capacity assessment

Two million registered accounts are not the same as two million simultaneous active users. Planning examples:
- 1% simultaneous: 20,000 active users.
- 5% simultaneous: 100,000 active users.
- 10% simultaneous: 200,000 active users.
- 100% simultaneous: 2,000,000 active users, an exceptional and extremely expensive event.

The system should be sized using requests per second, query mix, concurrent WebSocket connections (if Realtime is introduced), notification bursts and peak duration. Two million idle accounts do not each require a database connection. A pooler shares backend connections across many clients.

Current Nano compute is development-scale, not evidence of national-scale capacity. Supabase's published Nano reference limits are 60 direct database connections, 200 pooler clients and a default pool size of 15. These are not 200 simultaneous application users; the pooler multiplexes requests. The pool size is the number of backend connections available to the pooler, while the pooler-client limit counts clients connected to it. The database currently has useful primary/unique and lookup indexes, but real query plans and representative workload tests are absent.

Before scale-up:
1. Measure query latency and plans for real citizen/provider/admin workflows.
2. Review all RLS policies and SECURITY DEFINER functions for correctness and cost.
3. Add composite indexes only after EXPLAIN ANALYZE demonstrates the need.
4. Use the Supabase pooler for transient/serverless database connections; do not open one direct connection per browser/request.
5. Add pagination to all potentially large lists.
6. Cache only public directory content; never put private citizen data in a shared cache.
7. Consider read replicas only for measured read-heavy workloads; they do not scale writes and have replication lag.
8. Add a queue/worker for email, notification retries, reminders and bulk jobs.
9. Monitor CPU, memory, IOPS, query latency, pool wait, connections, API errors, Auth 429s, email bounces, queue depth and egress.
10. Define backup retention, recovery objectives and regularly test restores.

## 8. Indicative Supabase costs

Published Supabase pricing at review time:
- Free: $0; 50,000 monthly active users (MAU), 500 MB database, 5 GB egress, 1 GB file storage; Nano compute; free projects may pause after inactivity.
- Pro: from $25/month; 100,000 MAU included, then $0.00325 per additional MAU; 8 GB database disk; 250 GB egress; 100 GB file storage; daily backups retained 7 days.
- Team: from $599/month; Enterprise is custom.
- Compute, extra disk, egress, storage, Realtime peak connections, PITR and other usage can add costs.

Illustrative Pro MAU overage only:
- 200,000 MAU: 100,000 extra × $0.00325 = $325/month, plus plan and other usage.
- 600,000 MAU: 500,000 extra × $0.00325 = $1,625/month, plus plan and other usage.
- 2,000,000 MAU: 1,900,000 extra × $0.00325 = $6,175/month, plus plan and other usage.

Registered accounts are not all MAU in the same month. Two million registered accounts with 10% monthly activity differ greatly from two million monthly active users. These are not full monthly bills; compute, bandwidth, storage, email, support and monitoring are additional.

## 9. Authentication and email capacity

Supabase's built-in email service currently sends only to project team addresses and is limited to 2 emails per hour per project. It is best-effort and not suitable for public production. A Pro plan alone does not remove this limit. Public signup, email confirmation and password recovery require custom SMTP or a Send Email hook, domain authentication (SPF/DKIM/DMARC), bounce/complaint handling, monitoring and tuned rate limits.

Supabase documents a default 60-second per-user resend window and IP-based Auth limits. The frontend cooldown alone is not sufficient. At scale, email bursts, recovery abuse, bot protection and sender reputation need separate planning.

## 10. Storage, notifications, backups and monitoring

There are no Storage buckets and no Edge Functions today. If verification documents or case files are added, use private buckets, strict per-user/per-organisation policies, short-lived signed URLs, file-type/size restrictions and malware scanning. Avoid storing sensitive case documents in public buckets.

Notifications currently have database tables and UI reads, but no deployed Edge Function or verified delivery worker. Reliable email/SMS/in-app delivery needs a queue, retries, idempotency, delivery status, dead-letter handling and alerting.

Free tier has no automatic backups; Pro advertises daily backups retained 7 days. For sensitive mental-health referral data, select a backup/PITR strategy based on approved recovery-point and recovery-time objectives, then prove that restoration works.

## 11. Hosting and Rwanda latency

The database is in Frankfurt (eu-central-1). Measure latency from Rwanda before deciding whether to move regions. A CDN can accelerate static frontend assets and public directory content, but it cannot make private database queries local. Do not move regions without a backup and migration plan.

Google AI Studio's current publish flow is Cloud Run-based for eligible apps, but this specific deployment's service region, max instances, request concurrency, CPU/memory, startup behaviour, quotas, billing and custom-domain configuration were not inspected. Verify those settings and use the Google Cloud pricing calculator against actual request duration and memory/CPU needs.

## 12. Load test plan (not run)

No expensive load test was run.
After creating an isolated staging environment, start with 50, 100 and 250 concurrent sessions; then 500, 1,000, 2,500, 5,000 and 10,000. Test concurrent idle sessions separately from API request throughput and WebSocket connections. Simulate public browsing, authentication, request creation, notification reads, provider ticket review, admin coordination and recovery email bursts. Run cross-tenant privacy tests during load. Record p50/p95/p99 latency, error rate, DB CPU/memory/IOPS, pool wait, connection saturation, Auth 429s, queue lag and cost. Stop automatically on rising errors, connection exhaustion, privacy failure or unexpected spend.

Suggested initial targets to agree before testing: p95 public reads below 500 ms, p95 authenticated API below 750 ms, error rate below 0.5%, and zero cross-user/organisation data leakage. These are proposed targets, not measured results.

## 13. Safe improvements completed on the feature branch

- Corrected the English, Kinyarwanda and French privacy/accessibility notices so they no longer claim fully proven platform-wide protection or complete accessibility. The copy now describes the current access-control intent and explicitly notes that further testing is required.
- Fixed the shared header breakpoints so the collapsible navigation remains available on tablet widths below the desktop breakpoint.
- Changed homepage images from string-based /src/assets URLs to Vite asset imports, so the images are included in the production bundle.
- Added automated regression checks for tablet navigation and production homepage image imports.
- Refreshed the role/readiness documentation to remove older, now-outdated statements about admin self-read and appointment column permissions.

The latest completed code CI for commit 8d759f6e15a1c4ebce1034af27aa72c0ddf8ab3f passed TypeScript, tests and production build. The subsequent change to this audit document is documentation-only.

## 14. Required approvals and next steps

Requires owner approval:
- Any production SQL, migration, grant/policy/function change.
- Enabling leaked-password protection or changing hosted Auth settings.
- Custom SMTP provider/account and any associated paid service.
- Supabase plan/compute/storage/backup upgrades.
- Google Cloud/Cloud Run configuration or billing changes.
- Any load test that could incur cost or affect production.
- Merging PR #2 or changing main.

Safe next engineering work on the feature branch:
- Add automated negative API/RLS tests using isolated test accounts and staging.
- Finish the citizen/provider/admin workflows without inventing real provider data.
- Implement missing provider verification/onboarding, appointment creation, and internal communication only after the required data model and permissions are approved.
- Add responsive browser and trilingual end-to-end tests.

## Official references

- Supabase pricing: https://supabase.com/pricing
- Supabase scaling: https://supabase.com/kb/faqs/platform/scaling
- Supabase compute and connection limits: https://supabase.com/docs/guides/platform/compute-and-disk
- Supabase pooling and limits: https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits
- Supabase Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Supabase custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase Storage pricing: https://supabase.com/docs/guides/storage/pricing
- Google Cloud Run pricing: https://cloud.google.com/run/pricing
