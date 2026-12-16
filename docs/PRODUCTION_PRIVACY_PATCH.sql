-- Project Conqueror production privacy hardening
-- Applied directly to production on 2026-12-16 with owner approval.
-- No rows were deleted or modified. No existing RLS policy or prior migration
-- was changed or rerun.
--
-- PART 1: column-level SELECT grants. Internal note fields are not granted to
-- authenticated clients, while the existing safe fields remain selectable.
BEGIN;
REVOKE SELECT ON TABLE public.appointment_tickets FROM authenticated;
GRANT SELECT (
  id, ticket_code, citizen_id, request_id, organization_id, created_by,
  proposed_appointment_at, confirmed_appointment_at, appointment_location,
  agreed_price, currency, price_decision, doctor_response, status,
  created_at, updated_at, organization_response
) ON TABLE public.appointment_tickets TO authenticated;

REVOKE SELECT ON TABLE public.appointment_ticket_history FROM authenticated;
GRANT SELECT (
  id, appointment_ticket_id, old_status, new_status, changed_by, created_at
) ON TABLE public.appointment_ticket_history TO authenticated;

REVOKE SELECT ON TABLE public.request_status_history FROM authenticated;
GRANT SELECT (
  id, request_id, old_status, new_status, changed_by, created_at
) ON TABLE public.request_status_history TO authenticated;
COMMIT;

-- PART 2: secure staff retrieval.
-- Super admins can retrieve internal notes. An active organisation_admin can
-- retrieve only the provider response note for their own verified, consented
-- organisation ticket. Citizens and other provider staff are denied.
CREATE OR REPLACE FUNCTION public.get_authorized_appointment_notes(p_ticket_id uuid)
RETURNS TABLE (
  note_source text,
  note text,
  created_at timestamptz,
  author_user_id uuid
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_organization_id uuid;
  v_is_admin boolean := false;
  v_is_provider_admin boolean := false;
BEGIN
  IF v_user_id IS NULL OR p_ticket_id IS NULL THEN
    RAISE EXCEPTION 'Sign in and an appointment ticket are required.';
  END IF;

  SELECT t.request_id, t.organization_id
    INTO v_request_id, v_organization_id
  FROM public.appointment_tickets AS t
  WHERE t.id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.admin_members AS am
    WHERE am.user_id = v_user_id
      AND am.admin_role IN ('super_admin', 'coordinator', 'support_officer')
      AND am.active IS TRUE
  ) INTO v_is_admin;

  SELECT EXISTS (
    SELECT 1 FROM public.organization_members AS om
    WHERE om.user_id = v_user_id
      AND om.organization_id = v_organization_id
      AND om.member_role = 'organization_admin'
      AND om.active IS TRUE
  ) AND private.organization_can_access_ticket(p_ticket_id)
    INTO v_is_provider_admin;

  IF NOT v_is_admin AND NOT v_is_provider_admin THEN
    RAISE EXCEPTION 'You are not authorised to view internal appointment notes.';
  END IF;

  IF v_is_admin THEN
    RETURN QUERY
      SELECT 'provider_response'::text, t.organization_response_notes,
             t.updated_at, NULL::uuid
      FROM public.appointment_tickets AS t
      WHERE t.id = p_ticket_id
        AND NULLIF(pg_catalog.btrim(t.organization_response_notes), '') IS NOT NULL
      UNION ALL
      SELECT 'appointment_history'::text, h.notes, h.created_at, h.changed_by
      FROM public.appointment_ticket_history AS h
      WHERE h.appointment_ticket_id = p_ticket_id
        AND NULLIF(pg_catalog.btrim(h.notes), '') IS NOT NULL
      UNION ALL
      SELECT 'request_history'::text, h.notes, h.created_at, h.changed_by
      FROM public.request_status_history AS h
      WHERE h.request_id = v_request_id
        AND NULLIF(pg_catalog.btrim(h.notes), '') IS NOT NULL
      ORDER BY 3 DESC;
    RETURN;
  END IF;

  RETURN QUERY
    SELECT 'provider_response'::text, t.organization_response_notes,
           t.updated_at, NULL::uuid
    FROM public.appointment_tickets AS t
    WHERE t.id = p_ticket_id
      AND t.organization_id = v_organization_id
      AND NULLIF(pg_catalog.btrim(t.organization_response_notes), '') IS NOT NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_authorized_appointment_notes(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_authorized_appointment_notes(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_authorized_appointment_notes(uuid) TO authenticated;

-- Verification queries:
SELECT
  has_column_privilege('authenticated','public.appointment_tickets','organization_response_notes','SELECT') AS can_read_provider_response_notes,
  has_column_privilege('authenticated','public.appointment_ticket_history','notes','SELECT') AS can_read_appointment_history_notes,
  has_column_privilege('authenticated','public.request_status_history','notes','SELECT') AS can_read_request_history_notes,
  has_column_privilege('authenticated','public.appointment_tickets','status','SELECT') AS can_read_ticket_status,
  has_function_privilege('anon','public.get_authorized_appointment_notes(uuid)','EXECUTE') AS anon_can_call_private_notes_rpc,
  has_function_privilege('authenticated','public.get_authorized_appointment_notes(uuid)','EXECUTE') AS authenticated_can_call_role_checked_rpc;

-- Expected: first three FALSE, ticket status TRUE, anon RPC FALSE,
-- authenticated RPC TRUE (the function itself checks the caller's role).

-- ROLLBACK (restores the original broad table-level SELECT grants).
-- WARNING: this re-exposes the internal note columns to authenticated users.
-- Run only if intentionally reversing the privacy protection.
-- BEGIN;
-- GRANT SELECT ON TABLE public.appointment_tickets TO authenticated;
-- GRANT SELECT ON TABLE public.appointment_ticket_history TO authenticated;
-- GRANT SELECT ON TABLE public.request_status_history TO authenticated;
-- REVOKE ALL ON FUNCTION public.get_authorized_appointment_notes(uuid) FROM authenticated;
-- DROP FUNCTION public.get_authorized_appointment_notes(uuid);
-- COMMIT;
