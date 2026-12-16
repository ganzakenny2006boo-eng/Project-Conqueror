# Current Roles and Permissions

This concise page replaces the earlier permission snapshot. For the current reviewed behaviour, limitations, database checks and test gaps, see [the 16 December 2026 readiness and scalability assessment](./READINESS_AND_SCALABILITY_AUDIT_2026-12-16.md).

- Anonymous visitors: public homepage, verified Support Provider directory, active service directory and public information pages.
- Citizens: authenticated own-profile, own-request, own-consent, own-notification and own-appointment access. Internal note columns are not selectable by authenticated clients.
- Support Providers: one unified portal, active organisation membership required. Organisation administrators can respond to consented tickets and view their own organisation staff; doctor/staff roles are read-only.
- Administrators: active admin membership plus exact role required. Super admins have price/confirmation authority; coordinators and support officers coordinate prepared referrals; auditors are read-only.
- RLS and database function checks remain the authority. Hiding a frontend control is never a security boundary.

Important current limitations: no real providers are registered; no individual staff assignment, provider invitations, provider verification workflow, draft appointment creation UI, citizen management directory or internal staff messaging module is complete. The live negative API tests and full end-to-end role tests remain outstanding.

Do not infer launch readiness from the existence of the portals or passing CI.