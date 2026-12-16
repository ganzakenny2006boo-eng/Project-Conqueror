-- Project Conqueror: production privacy patch (DRAFT ONLY)
-- DO NOT EXECUTE until the project owner explicitly approves it.
--
-- Purpose:
--   Prevent authenticated browser/API clients from selecting internal provider
--   response notes and internal request/appointment history notes.
--
-- This does not delete or modify any rows. It does not change existing RLS
-- row policies. It preserves the existing safe fields used by the portals.
--
-- The private notes columns are intentionally unavailable to every
-- authenticated client role for now. If administrators later need to read
-- internal notes, add a narrowly role-checked server-side RPC or a dedicated
-- private notes table; do not restore broad table SELECT access.

BEGIN;

REVOKE SELECT ON TABLE public.appointment_tickets FROM authenticated;
GRANT SELECT (
  id,
  ticket_code,
  citizen_id,
  request_id,
  organization_id,
  created_by,
  proposed_appointment_at,
  confirmed_appointment_at,
  appointment_location,
  agreed_price,
  currency,
  price_decision,
  doctor_response,
  status,
  created_at,
  updated_at,
  organization_response
) ON TABLE public.appointment_tickets TO authenticated;

REVOKE SELECT ON TABLE public.appointment_ticket_history FROM authenticated;
GRANT SELECT (
  id,
  appointment_ticket_id,
  old_status,
  new_status,
  changed_by,
  created_at
) ON TABLE public.appointment_ticket_history TO authenticated;

REVOKE SELECT ON TABLE public.request_status_history FROM authenticated;
GRANT SELECT (
  id,
  request_id,
  old_status,
  new_status,
  changed_by,
  created_at
) ON TABLE public.request_status_history TO authenticated;

COMMIT;

-- Post-apply verification (run separately after approval):
SELECT
  has_column_privilege(
    'authenticated',
    'public.appointment_tickets',
    'organization_response_notes',
    'SELECT'
  ) AS can_read_provider_response_notes,
  has_column_privilege(
    'authenticated',
    'public.appointment_ticket_history',
    'notes',
    'SELECT'
  ) AS can_read_appointment_history_notes,
  has_column_privilege(
    'authenticated',
    'public.request_status_history',
    'notes',
    'SELECT'
  ) AS can_read_request_history_notes;
-- All three values must be false.
