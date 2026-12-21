# Administrator-mediated citizen booking

## Citizen-facing protocol

1. A signed-in citizen submits a support request with their preferred date/time, consultation mode, location and any affordability information they choose to share.
2. The request enters the administrator booking queue. The citizen receives a request reference and can track the request.
3. The administrator coordinates with a verified support provider. Provider coordination notes remain internal; provider identity is shown to the citizen only as part of the actual appointment proposal.
4. The administrator selects a verified provider and sends the citizen an appointment offer containing the provider, date/time, location or online meeting details, confirmed price in RWF, and an optional message.
5. The citizen can accept, decline or request a change. The decision is recorded against the citizen's own request and notifies active administrators.
6. Only after acceptance can an administrator confirm the appointment. Confirmation notifies the citizen and updates the request status.
7. The citizen can review the offer and its status from their account.

## Implemented application workflow

- Citizen dashboard loads only booking offers belonging to the signed-in citizen.
- Citizens can accept, decline or request a change from the appointment area.
- Administrator request inbox includes a proposal form and an offer status view.
- Administrators must select from the verified provider list; the database function independently checks that the selected organisation is verified.
- Administrators can confirm only an offer whose status is `Accepted`.
- Offer history, request status history, in-app notifications and audit records are written by the database functions.
- The provider assignment is an explicit foreign-key reference to the verified organisation. The citizen sees the provider name, date/time, location and RWF price in the offer.

## Backend migration

`neon/migrations/0002_admin_mediated_citizen_booking.sql` adds:
- `booking_offers` and `booking_offer_history`, both protected by RLS.
- `admin_send_booking_offer` for active administrators. It rejects unverified providers and invalid/past appointment proposals.
- `citizen_decide_booking_offer` for the request owner to accept, decline or request a change.
- `admin_confirm_booking_offer`, which refuses confirmation until the citizen has accepted.
- In-app notifications, request-status history and audit events.

Writes occur through SECURITY DEFINER functions with explicit role and ownership checks. Direct authenticated table writes are revoked. Citizens can read only their own offers; administrators can read the booking queue. Provider access to these offers is not granted by this workflow.

## Validation and rollout

- The migration was applied successfully to an isolated Neon validation branch.
- The final database sequence was exercised on the isolated branch using a temporary verified-provider fixture: administrator sends offer → citizen accepts → administrator confirms. The request and offer reached `Appointment confirmed` / `Confirmed`, and the provider identity and RWF price were preserved.
- Temporary request, offer, history, notification, audit and provider fixture rows were cleaned up. The test administrator was returned to its original inactive/password-setup-required state.
- GitHub Actions passed TypeScript, automated tests, production build and production-server smoke test for the feature branch.
- The migration has been applied to the primary Neon branch `br-holy-butterfly-bgm1plp5` (`main`) in the `project_conqueror` database. The booking tables and three booking RPCs are present.
- GitHub pull request #15 was merged into `feature/testing-readiness-auth-privacy`; merge commit `b231d09054678a9d1e8925e4c959b56c37f72709`. The `main` branch of GitHub was not changed.
- GitHub Actions run #426 passed TypeScript, automated tests, production build and production-server smoke test.
- The code has **not** been deployed to the published AI Studio site. Live sign-in and end-to-end citizen/provider/admin journeys remain to be tested.
- The live database currently has no provider organisations, services, provider applications, citizen requests, booking offers or active administrators. Do not treat the booking workflow as operational for real appointments until verified providers and authorised users are onboarded.
