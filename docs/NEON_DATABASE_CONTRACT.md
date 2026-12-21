# Project Conqueror — Neon Database Contract

This is the current runtime database contract for Project Conqueror. The reproducible schema snapshot is [`neon/migrations/0001_project_conqueror_baseline.sql`](../neon/migrations/0001_project_conqueror_baseline.sql). It contains DDL, constraints, indexes, RLS policies, grants and database functions only; it contains no row data or credentials.

## Identity and access model

Neon Managed Auth (Better Auth) owns identity records in `neon_auth`. Application records refer to `neon_auth.user.id`. The public Data API exposes only the `public` schema and uses the `anonymous` and `authenticated` database roles.

- Anonymous users can read only verified organisations and their active services.
- Citizens can read and update their own citizen profile and preferences, create their own requests, and read their own consent, appointment and notification records.
- Providers can read their own active organisation membership, assigned referrals only when active citizen consent exists, and their own staff invitations. Provider referral details are returned through an authorised function.
- Provider application evidence metadata and staff invitations live in the private schema. The browser cannot query those tables directly.
- Administrators are resolved from an active `admin_members` record and a private email allowlist. No administrator identities or allowlist rows have been migrated or seeded into Neon yet.
- Internal provider response notes and appointment/request history notes are not granted through ordinary table reads. The restricted `get_authorized_appointment_notes` function handles authorised note access.
- All 19 application tables have row-level security enabled.

## Application tables

### Public schema — 15 tables

| Table | Purpose |
|---|---|
| `citizens` | Citizen profile, preferred language and district |
| `organizations` | Support Provider organisations and verification state |
| `services` | Services offered by an organisation |
| `requests` | Citizen support requests and appointment preferences |
| `consent_records` | Citizen consent and withdrawal history |
| `appointment_tickets` | Provider referral and appointment workflow |
| `appointment_ticket_history` | Appointment status history |
| `request_status_history` | Request status history |
| `notifications` | Citizen notifications |
| `account_notifications` | Per-account in-app notifications |
| `organization_members` | Provider staff membership and role |
| `admin_members` | Administrator role and active state |
| `audit_logs` | Restricted administrative audit trail |
| `provider_applications` | Private Support Provider applications and review state |
| `account_preferences` | Persistent language preference |

### Private schema — 4 tables

| Table | Purpose |
|---|---|
| `admin_email_allowlist` | Restricted administrator identity allowlist |
| `organization_staff_invitations` | Provider staff invitations |
| `account_security` | Restricted password-setup security state |
| `provider_application_evidence` | Private evidence object metadata |

Provider evidence files are stored in the private Neon Object Storage bucket `provider-application-evidence`. The `pcstorage` Neon Function validates the caller through the Data API, uploads evidence, lists authorised evidence and returns short-lived download links.

## Workflow functions

The current schema contains 37 public/private functions. Key citizen/referral/appointment functions include:

- `create_appointment_ticket`
- `grant_referral_consent`
- `decline_referral_consent`
- `withdraw_referral_consent`
- `send_appointment_to_organization`
- `get_provider_referral_details`
- `respond_to_appointment`
- `propose_appointment_price`
- `decide_appointment_price`
- `schedule_appointment`
- `confirm_appointment`
- `reopen_rescheduled_referral`

Provider and administrative functions include:

- `submit_provider_application`
- `review_provider_application`
- `publish_verified_provider_application`
- `save_provider_service`
- `get_provider_org_staff`
- `create_provider_staff_invitation`
- `get_provider_org_staff_invitations`
- `get_my_provider_staff_invitations`
- `accept_provider_staff_invitation`
- `decline_provider_staff_invitation`
- `cancel_provider_staff_invitation`
- `is_active_admin`
- `is_allowlisted_admin_identity`
- `complete_admin_password_setup`
- `get_authorized_appointment_notes`
- `mark_own_notification_read`

All public functions are revoked from `PUBLIC` and anonymous access, then explicitly granted to authenticated users where required. Security-definer functions use a restricted search path.

## Referral rules

1. A citizen request is private to the citizen and authorised administrators.
2. An appointment ticket is created for a selected organisation.
3. The citizen explicitly grants or declines consent. Consent withdrawal is retained.
4. An administrator can send a referral only to a verified organisation and only while matching consent is active.
5. An authorised provider member can respond to an assigned referral only while consent remains active.
6. The provider proposes appointment details. The administrator proposes a price in RWF.
7. The citizen accepts or declines the price.
8. A Super Administrator confirms only the provider-proposed date/time/location; the workflow does not allow the administrator to substitute a different proposal.
9. Status transitions, notifications and audit events are recorded.

## Cutover and operational status

- Neon project and database are provisioned and named Project Conqueror.
- Public/private schema, RLS, grants and workflow functions are created.
- Private evidence bucket and `pcstorage` Function are deployed.
- No user or production data has been copied from Supabase.
- The published application and local development origins are now on Neon Auth's trusted-origins list.
- Shared Neon email delivery is not production-branded; custom SMTP is still required for branded email and recovery links.
- Production Google OAuth credentials are not configured.
- The frontend integration is in progress and must pass CI plus live end-to-end tests before production cutover.
