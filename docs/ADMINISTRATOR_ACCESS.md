# Project Conqueror — Administrator access and first-login setup

## Definitive allowlist

Only these two exact Supabase Auth email identities may hold administrator access:

- `ganzakenny2006boo@gmail.com`
- `lobbyq42@gmail.com`

Both are provisioned as `super_admin`. No password, password hash, temporary password, service-role key, or other credential is stored in this repository.

## Backend enforcement

Migration `20261217013321_two_identity_admin_allowlist.sql` is recorded as applied in the existing Supabase project. The matching migration file is retained in the working branch using that recorded version number.

It creates `private.admin_email_allowlist` in the non-exposed `private` schema, with only the two approved lowercase email addresses. API roles have no table privileges. Administrator resolution requires all of the following:

1. The authenticated Supabase Auth user ID matches the request's `auth.uid()`.
2. The current Auth email matches an enabled allowlist entry.
3. The same user has an `admin_members` row created only through the trusted migration or invitation trigger.
4. For normal workspace access, that row must be active and its initial-password-change flag must be cleared.
5. Any role-specific operation also requires the appropriate stored administrator role.

The backend guard trigger prevents inserting or activating an `admin_members` row for any other Auth identity. While initial password setup is pending, the row is deliberately inactive, so existing SECURITY DEFINER workflows that check `active = true` deny access. Existing non-allowlisted administrator rows are deactivated, not deleted. An authorised administrator's email cannot be changed through the normal Auth email-change flow. The `is_active_admin()` RPC is backed by the database allowlist, not frontend state, `user_metadata`, or client-editable values.

The existing administrator RLS policies for organisation, service and audit-log oversight are changed to use the allowlist checker. Existing SECURITY DEFINER workflows that check `admin_members` directly remain protected by the table guard trigger.

## No public administrator registration

The public registration interface continues to offer citizen registration only. The allowlist alone does not grant a role to a public signup. The database provisions a new allowlisted administrator only when the Auth account is created through a Supabase Auth invitation (`invited_at` is present). The Auth trigger also rejects ordinary self-registration or email changes that attempt to claim either reserved address. Ordinary public signup cannot create an administrator membership.

The administrator dashboard's invitation control can invite only the other email address in this fixed two-address set. The Edge Function independently validates the caller with `is_active_admin()` and validates the target against the fixed allowlist before using the server-side Auth Admin API.

## Initial password setup

For existing allowlisted Auth accounts, the migration sets the trusted Auth `app_metadata.must_change_password` flag. For future invited allowlisted accounts, the Auth trigger sets the same flag and creates an inactive `super_admin` membership with `must_change_password = true`. A second Auth trigger activates that membership only when the trusted password-setup function clears the Auth `app_metadata` flag.

When the flag is true, the application forces the account into the password-setup screen before rendering any administrator workspace. The `complete-admin-password-setup` Edge Function:

- Requires a valid signed-in session and the pending-allowlisted-admin database check. It cannot be used by citizens, providers, or other accounts.
- For an existing account, verifies the current password and requires a different replacement. A newly invited account can leave the current-password field blank because the database trigger sets a trusted invitation-only Auth metadata flag.
- Accepts the new password only over the authenticated HTTPS function request.
- Changes the password using the server-side Auth Admin API.
- Clears `app_metadata.must_change_password` in the same Auth Admin update.
- Does not log, persist in application tables, or return the password.

The browser never receives the service-role key. The function uses the Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` environment variables. The `invite-allowlisted-admin` function requires an already active allowlisted administrator and rejects every target except the other exact address. It sends an Auth invitation; it cannot create additional administrator identities. It additionally requires `ADMIN_INVITE_REDIRECT_URL` to be configured as an allowed Supabase Auth redirect URL. Never put these values in Git.

## Current live provisioning status — verified 19 December 2026

A read-only inspection of the connected Supabase project found two enabled administrator allowlist entries and one administrator membership. That membership is inactive and still requires initial password setup. There are currently zero active administrator memberships. No administrator was activated, no password was changed, and no new Auth account or membership was created during this work.

Because no administrator membership is currently active, the second allowlisted administrator cannot yet be invited through the application's protected invitation workflow. The existing allowlisted account must complete its required password-setup process first. This is an owner-controlled authentication step; it must not be bypassed with SQL or manual activation.

## Deployment and approval boundary

The administrator allowlist migration is already recorded as applied. All four repository Edge Functions are active in Supabase with JWT verification enabled; the deployed source for each was compared with its working-branch `index.ts` and matched exactly. The invitation redirect secrets and the deployed frontend environment values could not be read through the available connection, so their presence and correctness remain unverified. The owner must complete the existing administrator's required password setup and confirm the actual application origin / Auth redirect configuration before live login and invitation testing. No production account, password, membership, or secret was changed during this work.

The two Edge Functions are explicitly configured with `verify_jwt = true` in `supabase/config.toml`. Keep JWT verification enabled when deploying either function.
