-- Keep internal test fixtures out of citizen-facing provider and service discovery.
-- Verified organisations and active services remain visible; members and authorised
-- administrators retain access to their own records and oversight data.

BEGIN;

DROP POLICY IF EXISTS organizations_public_directory ON public.organizations;
CREATE POLICY organizations_public_directory
  ON public.organizations FOR SELECT TO anonymous
  USING (verified IS TRUE AND is_test_fixture IS FALSE);

DROP POLICY IF EXISTS organizations_authenticated_directory_or_member ON public.organizations;
CREATE POLICY organizations_authenticated_directory_or_member
  ON public.organizations FOR SELECT TO authenticated
  USING (
    (verified IS TRUE AND is_test_fixture IS FALSE)
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = organizations.id
        AND om.user_id = auth.uid()
        AND om.active IS TRUE
    )
    OR EXISTS (
      SELECT 1 FROM public.admin_members am
      WHERE am.user_id = auth.uid()
        AND am.active IS TRUE
        AND am.admin_role IN ('super_admin','coordinator','support_officer','auditor')
    )
  );

DROP POLICY IF EXISTS services_public_directory ON public.services;
CREATE POLICY services_public_directory
  ON public.services FOR SELECT TO anonymous
  USING (
    active IS TRUE
    AND EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = services.organization_id
        AND o.verified IS TRUE
        AND o.is_test_fixture IS FALSE
    )
  );

DROP POLICY IF EXISTS services_authenticated_directory_or_member ON public.services;
CREATE POLICY services_authenticated_directory_or_member
  ON public.services FOR SELECT TO authenticated
  USING (
    (
      active IS TRUE
      AND EXISTS (
        SELECT 1 FROM public.organizations o
        WHERE o.id = services.organization_id
          AND o.verified IS TRUE
          AND o.is_test_fixture IS FALSE
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = services.organization_id
        AND om.user_id = auth.uid()
        AND om.active IS TRUE
    )
    OR EXISTS (
      SELECT 1 FROM public.admin_members am
      WHERE am.user_id = auth.uid()
        AND am.active IS TRUE
        AND am.admin_role IN ('super_admin','coordinator','support_officer','auditor')
    )
  );

COMMIT;
