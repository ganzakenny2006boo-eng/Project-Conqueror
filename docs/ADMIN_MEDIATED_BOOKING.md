# Project Conqueror booking workflow

## Canonical workflow used by the application

The canonical workflow is the consent-gated provider referral flow backed by `appointment_tickets`. The citizen's request, referral consent, provider response, provider-proposed schedule, administrator price proposal, citizen price decision and administrator confirmation all belong to this single workflow.

1. A signed-in citizen submits a support request and preferred appointment details.
2. An authorised coordinator or support officer selects a verified provider that offers the requested active service and prepares a draft referral ticket.
3. The citizen sees the proposed provider and must explicitly consent to sharing the request. Until consent is recorded, the provider cannot read the referral details or respond.
4. Once the citizen consents, the database sends the referral to the provider and records the consent and status history.
5. An authorised provider organisation administrator accepts, rejects or requests a change to the referral.
6. If accepted, the provider proposes a future appointment date, time and location.
7. A super administrator proposes the RWF price. The citizen can accept, decline or request a price change.
8. Only after provider approval, active citizen consent and citizen price acceptance can a super administrator confirm the appointment. The database requires the confirmed date, time and location to match the provider's exact proposal.
9. The citizen, provider and authorised administrators receive in-app notifications. The citizen can review the appointment and status history in their account.

## Backend enforcement

The primary Neon database implements this flow with the `appointment_tickets`, `consent_records`, `requests`, `appointment_ticket_history`, `request_status_history` and `account_notifications` tables.

The workflow is enforced by database functions including:

- `create_appointment_ticket`: active referral coordinator, verified provider, active provider membership and matching active service checks.
- `grant_referral_consent`: citizen ownership, draft state and consent record; sends the referral only after consent.
- `respond_to_appointment`: active provider membership and consent checks.
- `schedule_appointment`: only the authorised provider administrator can propose a future date/time and location.
- `propose_appointment_price`: only an active super administrator can propose the RWF price after provider scheduling.
- `decide_appointment_price`: only the request-owning citizen can accept, decline or request a change.
- `confirm_appointment`: only an active super administrator can confirm, and only the exact provider proposal after citizen price acceptance and active consent.

The relevant tables have row-level security enabled. The workflow functions are SECURITY DEFINER with a fixed `pg_catalog` search path; anonymous execution is revoked and authenticated execution is granted. The functions also perform role, ownership, provider verification and consent checks.

## UI integration

- The citizen portal already supports submitting requests, reviewing referral consent, responding to a proposed price and viewing appointment status.
- The provider portal already supports referral responses and appointment schedule proposals.
- The administrator portal supports provider review, price proposals and appointment confirmation.
- The administrator request inbox now prepares a draft referral ticket and filters providers against the requested active public service. The citizen's consent remains the gate before provider access.

## Separate booking-offer schema

The `booking_offers` and `booking_offer_history` tables and their `admin_send_booking_offer`, `citizen_decide_booking_offer` and `admin_confirm_booking_offer` functions are present in migration `0002_admin_mediated_citizen_booking.sql`, but are not the UI's canonical workflow. Do not create a second live booking path or mix these records with appointment tickets. Keep them dormant until a separately reviewed migration formally consolidates or removes them.

## Provider onboarding targets supplied by the project owner

The requested onboarding names are:

- Ndera Hospital (requested as the initial test provider)
- Solid Minds Clinic
- Dr Kenny
- Dr Derrick

These names are onboarding targets, not evidence of registration, partnership, verification or availability. The current primary Neon database has no organisation or provider-application rows. Do not create public verified listings, staff memberships, services, prices or appointment availability from names alone. Each provider must complete the appropriate provider application and evidence review; only verified organisations with an active authorised provider administrator and active service can receive referrals.

## Current live readiness

Read-only checks of the primary Neon branch `br-holy-butterfly-bgm1plp5`, database `project_conqueror`, confirmed that the appointment and booking tables and workflow functions exist, all 17 public tables have RLS enabled, and the canonical workflow functions are SECURITY DEFINER with a fixed search path and no anonymous EXECUTE privilege.

The live database currently contains:
- 0 provider organisations;
- 0 active public services;
- 0 citizen profiles or requests;
- 0 appointment tickets or booking offers;
- 2 administrator memberships, both inactive and requiring password setup.

The provider directory and booking process cannot be treated as operational for real clients until genuine provider applications are reviewed, providers and active services are verified, authorised provider staff are onboarded, at least one administrator account is activated through the intended secure setup flow, and the full citizen/provider/administrator journey is tested against the deployed application.

No provider names, contacts, service offerings, prices, availability or partnerships may be fabricated or marked verified without evidence.
