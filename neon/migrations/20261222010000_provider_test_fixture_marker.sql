-- Add an explicit marker so isolated test-provider fixtures are never presented as verified real providers.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS is_test_fixture boolean NOT NULL DEFAULT false;
