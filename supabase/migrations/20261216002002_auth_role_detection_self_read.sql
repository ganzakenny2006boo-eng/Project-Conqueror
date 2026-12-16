-- Project Conqueror
-- Already recorded in the existing Supabase production migration history (version 20261216002002). Do not execute again.
-- Source branch: fix/auth-role-detection
-- The rollback section below is documentation only; do not run without approval.
--
-- Pre-conditions verified on 2026-12-16:
--   * both tables have user_id UUID NOT NULL and active BOOLEAN NOT NULL
--   * RLS is already enabled on both tables
--   * neither table currently has an RLS policy
--   * authenticated and anon currently have no effective table privileges
--   * no authenticated INSERT or UPDATE privilege exists
--
-- APPLICATION IMPACT:
-- The provider portal now calls get_provider_org_staff(organizationId) for
-- organization_admin accounts. This SECURITY DEFINER RPC checks active
-- membership and exact organisation identity before returning staff rows.
-- Ordinary doctors and staff continue to receive only their own membership.
--
-- No INSERT, DELETE, or role-management permission is granted.

BEGIN;

GRANT SELECT ON TABLE public.admin_members TO authenticated;
GRANT SELECT ON TABLE public.organization_members TO authenticated;

CREATE POLICY "authenticated_read_own_active_admin_membership"
ON public.admin_members
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND active IS TRUE
);

CREATE POLICY "authenticated_read_own_active_provider_membership"
ON public.organization_members
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND active IS TRUE
);

-- Provider staff listing is exposed only through this narrowly scoped RPC.
-- No table-wide SELECT is granted for cross-member reads.
CREATE OR REPLACE FUNCTION public.get_provider_org_staff(
  p_organization_id uuid
)
RETURNS TABLE (
  id uuid,
  organization_id uuid,
  user_id uuid,
  member_role text,
  active boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR p_organization_id IS NULL THEN
    RAISE EXCEPTION 'Sign in and an organisation are required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organization_members AS caller
    WHERE caller.organization_id = p_organization_id
      AND caller.user_id = (SELECT auth.uid())
      AND caller.member_role = 'organization_admin'
      AND caller.active IS TRUE
  ) THEN
    RAISE EXCEPTION 'You are not authorised to view this organisation staff list.';
  END IF;

  RETURN QUERY
  SELECT om.id, om.organization_id, om.user_id,
         om.member_role, om.active, om.created_at
  FROM public.organization_members AS om
  WHERE om.organization_id = p_organization_id
  ORDER BY om.created_at ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_provider_org_staff(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_provider_org_staff(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_provider_org_staff(uuid) TO authenticated;

-- Citizens may withdraw only their own active consent. Column-level UPDATE
-- privilege prevents changes to consent text or ownership links.
GRANT UPDATE (consent_given, withdrawn_at)
ON TABLE public.consent_records TO authenticated;

CREATE POLICY "Citizens can withdraw their own active consent"
ON public.consent_records
FOR UPDATE
TO authenticated
USING (
  citizen_id = (SELECT auth.uid())
  AND consent_given IS TRUE
  AND withdrawn_at IS NULL
)
WITH CHECK (
  citizen_id = (SELECT auth.uid())
  AND consent_given IS FALSE
  AND withdrawn_at IS NOT NULL
);

-- This event-trigger function is not an application RPC endpoint.
-- Keep it executable by its owner/event-trigger machinery, not API roles.
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM anon;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM authenticated;

-- Restore only the SELECT paths already used by the existing portals.
-- Row access remains constrained by the policies below.
GRANT SELECT ON TABLE public.appointment_tickets TO authenticated;
GRANT SELECT ON TABLE public.appointment_ticket_history TO authenticated;
GRANT SELECT ON TABLE public.account_notifications TO authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;

CREATE POLICY "Active administrators read requests"
ON public.requests
FOR SELECT
TO authenticated
USING ((SELECT public.is_active_admin()));

CREATE POLICY "Active administrators read appointment tickets"
ON public.appointment_tickets
FOR SELECT
TO authenticated
USING ((SELECT public.is_active_admin()));

CREATE POLICY "Provider members read their own organisation"
ON public.organizations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.organization_members AS om
    WHERE om.organization_id = organizations.id
      AND om.user_id = (SELECT auth.uid())
      AND om.active IS TRUE
  )
);

CREATE POLICY "Provider members read their own organisation services"
ON public.services
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.organization_members AS om
    WHERE om.organization_id = services.organization_id
      AND om.user_id = (SELECT auth.uid())
      AND om.active IS TRUE
  )
);

CREATE POLICY "Oversight administrators read organisations"
ON public.organizations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admin_members AS am
    WHERE am.user_id = (SELECT auth.uid())
      AND am.active IS TRUE
      AND am.admin_role IN ('super_admin', 'auditor')
  )
);

CREATE POLICY "Oversight administrators read services"
ON public.services
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admin_members AS am
    WHERE am.user_id = (SELECT auth.uid())
      AND am.active IS TRUE
      AND am.admin_role IN ('super_admin', 'auditor')
  )
);

CREATE POLICY "Oversight administrators read audit logs"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admin_members AS am
    WHERE am.user_id = (SELECT auth.uid())
      AND am.active IS TRUE
      AND am.admin_role IN ('super_admin', 'auditor')
  )
);

-- Align the backend sender authorization with the documented admin role matrix.
CREATE OR REPLACE FUNCTION public.send_appointment_to_organization(p_ticket_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$

DECLARE
    v_user_id uuid;
    v_ticket_code text;
    v_old_status text;
    v_request_id uuid;
    v_citizen_id uuid;
    v_organization_id uuid;
    v_verified boolean;
    v_notification_count integer := 0;

BEGIN
    v_user_id := auth.uid();

    -- Require a signed-in user.
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'You must sign in first.';
    END IF;

    -- Only an active appointment coordinator may send appointments.
    IF NOT EXISTS (
        SELECT 1
        FROM public.admin_members AS am
        WHERE am.user_id = v_user_id
          AND am.admin_role IN ('super_admin', 'coordinator', 'support_officer')
          AND am.active = true
    ) THEN
        RAISE EXCEPTION 'Only an active super admin, coordinator or support officer can send appointments.';
    END IF;

    -- Lock and check the appointment and its linked records.
    SELECT
        t.ticket_code,
        t.status,
        t.request_id,
        t.citizen_id,
        t.organization_id,
        o.verified
    INTO
        v_ticket_code,
        v_old_status,
        v_request_id,
        v_citizen_id,
        v_organization_id,
        v_verified
    FROM public.appointment_tickets AS t
    JOIN public.requests AS r
      ON r.id = t.request_id
     AND r.citizen_id = t.citizen_id
    JOIN public.organizations AS o
      ON o.id = t.organization_id
    WHERE t.id = p_ticket_id
    FOR UPDATE OF t;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Appointment or linked records could not be found.';
    END IF;

    -- Only draft appointments may be sent.
    IF v_old_status <> 'Draft' THEN
        RAISE EXCEPTION 'Only draft appointments can be sent.';
    END IF;

    -- Require a verified organisation.
    IF v_verified IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'The organisation is not verified.';
    END IF;

    -- Require recorded, active consent for this exact request
    -- and organisation.
    IF NOT EXISTS (
        SELECT 1
        FROM public.consent_records AS c
        WHERE c.citizen_id = v_citizen_id
          AND c.request_id = v_request_id
          AND c.organization_id = v_organization_id
          AND c.consent_given = true
          AND c.consented_at IS NOT NULL
          AND c.withdrawn_at IS NULL
    ) THEN
        RAISE EXCEPTION 'Recorded active citizen consent is required.';
    END IF;

    -- Require at least one active organisation administrator.
    IF NOT EXISTS (
        SELECT 1
        FROM public.organization_members AS om
        WHERE om.organization_id = v_organization_id
          AND om.member_role = 'organization_admin'
          AND om.active = true
    ) THEN
        RAISE EXCEPTION 'No active organisation administrator is available.';
    END IF;

    -- Change the appointment status.
    UPDATE public.appointment_tickets
    SET
        status = 'Sent to organization',
        updated_at = pg_catalog.now()
    WHERE id = p_ticket_id;

    -- Record the status change.
    INSERT INTO public.appointment_ticket_history (
        appointment_ticket_id,
        old_status,
        new_status,
        changed_by
    )
    VALUES (
        p_ticket_id,
        v_old_status,
        'Sent to organization',
        v_user_id
    );

    -- Create notifications for active organisation administrators.
    v_notification_count :=
        private.create_appointment_sent_notifications(p_ticket_id);

    -- Do not mark the appointment as sent without a new notification.
    IF v_notification_count = 0 THEN
        RAISE EXCEPTION 'No new organisation notification was created.';
    END IF;

    RETURN v_ticket_code;

END;
$function$;

COMMIT;

-- ROLLBACK (run only if the migration has been applied and rollback is approved):
-- BEGIN;
-- DROP POLICY IF EXISTS "authenticated_read_own_active_admin_membership"
--   ON public.admin_members;
-- DROP POLICY IF EXISTS "authenticated_read_own_active_provider_membership"
--   ON public.organization_members;
-- REVOKE SELECT ON TABLE public.admin_members FROM authenticated;
-- REVOKE SELECT ON TABLE public.organization_members FROM authenticated;
-- DROP POLICY IF EXISTS "Citizens can withdraw their own active consent"
--   ON public.consent_records;
-- REVOKE UPDATE (consent_given, withdrawn_at)
--   ON TABLE public.consent_records FROM authenticated;
-- DROP POLICY IF EXISTS "Active administrators read requests" ON public.requests;
-- DROP POLICY IF EXISTS "Active administrators read appointment tickets" ON public.appointment_tickets;
-- DROP POLICY IF EXISTS "Provider members read their own organisation" ON public.organizations;
-- DROP POLICY IF EXISTS "Provider members read their own organisation services" ON public.services;
-- DROP POLICY IF EXISTS "Oversight administrators read organisations" ON public.organizations;
-- DROP POLICY IF EXISTS "Oversight administrators read services" ON public.services;
-- DROP POLICY IF EXISTS "Oversight administrators read audit logs" ON public.audit_logs;
-- REVOKE SELECT ON TABLE public.appointment_tickets FROM authenticated;
-- REVOKE SELECT ON TABLE public.appointment_ticket_history FROM authenticated;
-- REVOKE SELECT ON TABLE public.account_notifications FROM authenticated;
-- REVOKE SELECT ON TABLE public.audit_logs FROM authenticated;
-- DROP FUNCTION IF EXISTS public.get_provider_org_staff(uuid);
-- GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO PUBLIC;
-- COMMIT;
