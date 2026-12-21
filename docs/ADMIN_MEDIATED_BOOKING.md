# Administrator-mediated citizen booking

## Citizen-facing protocol

1. A signed-in citizen submits a support request with their preferred date/time, consultation mode, location and any affordability information they choose to share.
2. The request enters the administrator booking queue. The citizen receives a request reference and can track the request.
3. The administrator coordinates with an appropriate verified provider outside the citizen-facing workflow. Provider contact details and internal coordination notes are not exposed to the citizen.
4. The administrator sends one appointment offer to the citizen. The offer contains the proposed provider name (when known), date/time, location, RWF price and a message for the citizen.
5. The citizen can accept, decline or request a change. The decision is recorded against the citizen's own request and notifies active administrators.
6. Only after acceptance can an administrator confirm the appointment. Confirmation notifies the citizen and updates the request status.
7. The citizen can review the offer and its status history from their account.

## Backend migration

`0002_admin_mediated_citizen_booking.sql` adds:
- `booking_offers` and `booking_offer_history`, both protected by RLS.
- `admin_send_booking_offer` for an active administrator to send or revise an offer.
- `citizen_decide_booking_offer` for the request owner to accept, decline or request a change.
- `admin_confirm_booking_offer`, which refuses confirmation until the citizen has accepted.
- In-app notifications, request-status history and audit records.

The migration deliberately does not create a provider login, provider-side referral, or automatic email delivery. Provider coordination remains an administrator responsibility in this workflow.

## Important implementation status

This migration is a backend foundation only. It must be integrated into the citizen and administrator dashboards, translated into English/Kinyarwanda/French, and covered by automated tests before it is applied to the live branch or described as an operational booking feature. Do not expose internal administrator notes or provider contact details in citizen views.
