-- TEST BRANCH ONLY.
-- Run only against the isolated Neon branch "project-conqueror-test-journey".
-- These records exist solely to exercise the service discovery and booking flow.
-- They do not confirm any real-world partnership, qualification, service, price,
-- location, or availability. Never run this seed against the production/main branch.

INSERT INTO public.organizations
  (name, description, provider_type, verified, is_test_fixture)
SELECT v.name,
       'TEST FIXTURE ONLY. This record is isolated to the Project Conqueror test branch and does not confirm a real-world partnership, qualification, service, price, location, or availability.',
       'Support provider (test fixture)', true, true
FROM (VALUES ('Ndera Clinic'), ('Dr Kenny'), ('Dr Derrick')) AS v(name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.organizations o
  WHERE o.name = v.name AND o.is_test_fixture IS TRUE
);

INSERT INTO public.services
  (organization_id, name, description, category, location, active)
SELECT o.id, c.category,
       'TEST FIXTURE ONLY. This category-to-provider mapping exists only to exercise the discovery and booking workflow. It is not a claim that this provider offers this service.',
       c.category, NULL, true
FROM public.organizations o
CROSS JOIN (VALUES
  ('Counselling'),
  ('Psychological support'),
  ('Psychiatric services'),
  ('Family and relationship support'),
  ('Youth and adolescent support'),
  ('Stress management'),
  ('Community and nonprofit support'),
  ('Psychosocial support'),
  ('Urgent support and crisis referrals'),
  ('Professional consultations'),
  ('Other support services')
) AS c(category)
WHERE o.is_test_fixture IS TRUE
  AND o.name IN ('Ndera Clinic', 'Dr Kenny', 'Dr Derrick')
  AND NOT EXISTS (
    SELECT 1 FROM public.services s
    WHERE s.organization_id = o.id
      AND s.category = c.category
      AND s.description LIKE 'TEST FIXTURE ONLY.%'
  );
