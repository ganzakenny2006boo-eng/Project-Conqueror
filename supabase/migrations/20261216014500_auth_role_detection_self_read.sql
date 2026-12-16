-- Project Conqueror
-- Draft only: self-row SELECT access for authenticated role resolution.
-- Target: fix/auth-role-detection
-- This file has NOT been executed against the production database.
--
-- Pre-conditions verified on 2026-12-16:
--   * both tables have user_id UUID NOT NULL and active BOOLEAN NOT NULL
--   * RLS is already enabled on both tables
--   * neither table currently has an RLS policy
--   * authenticated and anon currently have no effective table privileges
--   * no authenticated INSERT or UPDATE privilege exists
--
-- IMPORTANT APPLICATION IMPACT:
-- ProviderPortalPage currently calls fetchProviderStaffMembers(organizationId)
-- for organization_admin accounts. That query expects to read other members
-- in the same organization. The strict self-only policy below intentionally
-- prevents that query from returning other users' rows. Resolve that UI
-- requirement through a separately authorised server-side workflow, or
-- explicitly defer the staff list feature, before applying this migration.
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
-- DROP FUNCTION IF EXISTS public.get_provider_org_staff(uuid);
-- COMMIT;
