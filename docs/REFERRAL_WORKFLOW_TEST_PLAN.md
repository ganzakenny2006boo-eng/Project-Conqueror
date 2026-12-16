# Citizen-to-Support-Provider Referral Workflow — Test Plan

**Scope:** Functional testing for the consent-gated referral journey.
**Code branch:** feature/testing-readiness-auth-privacy
**Database status:** The migration below is committed to this branch but has not been applied to any Supabase project.

## Test-only identity and data rules

Run this plan only against an isolated Supabase development branch. Do not create demo providers, citizen requests, tickets, consent records or notifications in production.

Use clearly named test accounts:
- PC TEST ADMIN — active super_admin.
- PC TEST CITIZEN — ordinary citizen account.
- PC TEST PROVIDER ADMIN — organization_admin for a test-only provider.

Use a test-only provider organisation whose name begins TEST ONLY — DO NOT CONTACT. Set its verified flag only in the isolated development database so the real directory remains empty. Add one test-only mental-health support service. Do not reuse a real provider name, contact detail, licence or partnership claim.

## Implemented workflow in the feature branch

1. Citizen signs up or signs in. Existing AuthContext checks admin and provider roles before citizen provisioning.
2. Citizen can browse the verified Support Provider directory and active services, then submit a private support request.
3. An active super admin, coordinator or support officer chooses a verified provider and creates a draft referral ticket.
4. The citizen receives an in-app notification and sees the selected provider and the full consent statement in their preferred language.
5. The citizen must explicitly tick the consent checkbox. Granting consent records the exact provider-specific consent text and timestamp, then sends the referral to the provider. Declining consent closes that draft referral without sharing the request.
6. Only the assigned organisation's active organisation administrator can read the consented referral summary and respond. The summary contains the citizen's name, district, request reference, request description and selected service; it does not return the citizen's email or phone.
7. Provider response is recorded; the citizen and authorised administrators receive in-app notifications.
8. An active super admin proposes the RWF price after provider approval. The citizen accepts or declines.
9. The appointment can be confirmed only by an active super admin, after provider approval, citizen price acceptance and active consent. The confirmation date must be in the future and the location non-empty.
10. Status history and audit records are written for the key referral, consent, response, price-decision and confirmation events.

## Required negative API tests

Use separate authenticated sessions and verify that:
- A citizen cannot create a referral ticket or grant consent for another citizen's ticket.
- A citizen cannot call provider referral-summary RPCs.
- A provider administrator cannot read a ticket assigned to another organisation.
- A provider administrator cannot read a ticket before the citizen consents.
- A provider administrator cannot access internal administrator notes.
- A provider cannot propose prices or confirm appointments.
- A coordinator/support officer cannot propose prices or confirm appointments.
- An auditor cannot create or change referral records.
- A citizen cannot confirm an appointment directly, even after accepting the price.
- A provider response, citizen price decision or confirmation does not expose private notes to the citizen.

## Required end-to-end evidence

For each step, capture the test account role, test ticket code, status before/after, returned RPC result, expected notification recipient and result of the negative access check. Do not capture passwords, OTPs, access tokens or sensitive real-person case details.

Test the same journey with English, Kinyarwanda and French selected. Confirm the consent statement and all in-app notification copy are displayed in the selected language.

## Current test blockers

- Production has no provider organisations, services, requests, appointment tickets or consent records. This is intentional; no test data has been inserted there.
- No Supabase development branch exists yet. Creating one currently has a quoted cost of USD $0.01344 per hour. It has not been created because paid infrastructure requires owner approval.
- The migration has not been applied to a database, so the new RPCs are not available in production.
- No isolated test Auth accounts exist yet. They must be created in the development branch before the role-based API and UI journey can be executed.
- GitHub CI verifies TypeScript, automated repository tests and the production build. It does not replace authenticated browser or database integration tests.

## Migration

supabase/migrations/20261216090000_complete_referral_workflow.sql

Apply this migration only to the approved isolated development branch during testing. Do not apply it to production until the owner has reviewed the test evidence and separately approved deployment.
