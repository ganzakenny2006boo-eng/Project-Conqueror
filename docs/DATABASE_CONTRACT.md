# Database Contract — Project Conqueror

Production project: `kawcbwhqcbzyemjuopcu`. The frontend uses the public Supabase URL and publishable/anon key only. It must never contain the service-role key or database password.

## Application tables

All 15 public application tables have Row Level Security enabled.

| Table | Purpose |
|---|---|
| `citizens` | Private citizen profile, keyed to `auth.uid()`. |
| `organizations` | Support Provider organisations; public reads are limited to verified organisations. |
| `services` | Provider services; public reads are limited to active services from verified organisations. |
| `requests` | Citizen support requests and tracking references. |
| `request_status_history` | Citizen-owned request history; active administrators can also read for coordination. |
| `consent_records` | Explicit citizen consent for a specific request/provider relationship. |
| `appointment_tickets` | Referral and appointment workflow state. |
| `appointment_ticket_history` | History for tickets visible to the citizen owner, consented provider organisation administrator, or active administrator. |
| `notifications` | Private citizen notifications. |
| `account_notifications` | Private in-app notifications for citizens, providers, and administrators. |
| `organization_members` | Provider account membership and role. |
| `admin_members` | Administrator membership and role. |
| `audit_logs` | Restricted administrative audit records. |
| `provider_applications` | Private provider application and review records. |
| `account_preferences` | User-owned preferences, including language selection. |

## Verified access controls

- Authenticated SELECT grants exist on `appointment_tickets`, `appointment_ticket_history`, and `request_status_history`; RLS policies scope the returned rows.
- Citizens can read their own requests, consent records, notifications, appointment tickets, and histories.
- Provider access to appointment tickets and referral details is limited to active organisation administrators and active consent for the specific citizen/request/provider relationship.
- Active administrators can read the records required for authorised coordination and oversight.
- Public organisation/service reads remain limited to verified organisations and active services from verified organisations.
- Consent withdrawal is handled through a transactional SECURITY DEFINER RPC rather than direct client-side table updates.

## Appointment/referral RPC contract

The frontend uses these production RPCs with matching parameter names:

- `create_appointment_ticket(p_request_id, p_organization_id)` — an authorised coordinator creates a draft ticket for an open request and verified provider.
- `grant_referral_consent(p_ticket_id, p_language)` — the citizen grants explicit consent; the RPC records consent and sends the referral.
- `decline_referral_consent(p_ticket_id)` — the citizen declines the proposed referral.
- `send_appointment_to_organization(p_ticket_id)` — authorised referral coordination action where applicable.
- `respond_to_appointment(p_ticket_id, p_response, p_notes)` — the provider organisation administrator responds.
- `propose_appointment_price(p_ticket_id, p_price, p_currency)` — the super administrator proposes the fee.
- `decide_appointment_price(p_ticket_id, p_decision)` — the citizen accepts or declines the proposed fee.
- `schedule_appointment(p_ticket_id, p_proposed_appointment_at, p_location)` — the provider organisation administrator proposes the schedule after approval and price acceptance.
- `confirm_appointment(p_ticket_id, p_confirmed_at, p_location)` — the super administrator confirms the exact provider-proposed schedule.
- `withdraw_referral_consent(p_consent_id)` — the citizen withdraws consent; active referrals are cancelled and access is revoked.
- `is_active_admin()` and the self-read policy on `admin_members` support administrator role resolution.
- `get_provider_org_staff(p_organization_id)` returns staff only to an active administrator of that organisation.

Other production functions support provider applications, provider staff invitations, service management, notifications, and audit operations. They remain subject to their own role and row-level checks.

## Appointment status values

- `Draft`
- `Sent to organization`
- `Received by organization`
- `Awaiting doctor response`
- `Awaiting citizen price approval`
- `Awaiting appointment confirmation`
- `Confirmed`
- `Declined by organization`
- `Declined by citizen`
- `Reschedule requested`
- `Completed`
- `Cancelled`

## Operational notes

- A referral ticket cannot be created until at least one Support Provider is registered, verified, and has an active organisation administrator. No provider organisations are registered yet; this is intentional pending agreements.
- The tracked `.env.production` supplies `VITE_SUPABASE_URL`, the public `VITE_SUPABASE_ANON_KEY` publishable key, and `VITE_SUPABASE_ENABLE_LIVE=true`. Google AI Studio must sync `main` and build in production mode to load this configuration.
- Test the citizen, provider, and administrator roles with real test accounts after the latest app build is published. Do not use real sensitive citizen records for first-pass testing.
