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
-- No INSERT, UPDATE, DELETE, or role-management permission is granted.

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

COMMIT;

-- ROLLBACK (run only if the migration has been applied and rollback is approved):
-- BEGIN;
-- DROP POLICY IF EXISTS "authenticated_read_own_active_admin_membership"
--   ON public.admin_members;
-- DROP POLICY IF EXISTS "authenticated_read_own_active_provider_membership"
--   ON public.organization_members;
-- REVOKE SELECT ON TABLE public.admin_members FROM authenticated;
-- REVOKE SELECT ON TABLE public.organization_members FROM authenticated;
-- COMMIT;
