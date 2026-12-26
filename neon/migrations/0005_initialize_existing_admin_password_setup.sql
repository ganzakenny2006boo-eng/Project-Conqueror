-- Initialize the password-setup state for existing, allowlisted super administrators.
-- This does not activate accounts or alter credentials. Each administrator must complete
-- the normal Neon Auth password-reset flow before complete_admin_password_setup() can activate access.

INSERT INTO private.account_security
  (user_id, must_change_password, must_set_provider_password, password_setup_started_at, updated_at)
SELECT am.user_id, true, false, now(), now()
FROM public.admin_members am
JOIN neon_auth."user" u ON u.id = am.user_id
JOIN private.admin_email_allowlist al
  ON al.email = lower(btrim(u.email))
 AND al.enabled IS TRUE
WHERE am.admin_role = 'super_admin'
  AND am.active IS FALSE
  AND am.must_change_password IS TRUE
ON CONFLICT (user_id) DO UPDATE
SET must_change_password = true,
    password_setup_started_at = COALESCE(private.account_security.password_setup_started_at, now()),
    updated_at = now();
