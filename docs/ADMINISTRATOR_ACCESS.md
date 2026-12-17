# Project Conqueror — Administrator access and first-login setup

## Definitive allowlist

Only these two exact Supabase Auth email identities may hold administrator access:

- `ganzakenny2006boo@gmail.com`
- `lobbyq42@gmail.com`

Both are provisioned as `super_admin`. No password, password hash, temporary password, service-role key, or other credential is stored in this repository.

## Backend enforcement

Migration `20261217180000_two_identity_admin_allowlist.sql` is prepared for owner review; it has **not** been applied to production.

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

## Production provisioning status at preparation time

A read-only inspection of the connected production project found one existing Auth account matching the allowlist: `lobbyq42@gmail.com`. No Auth account was found for `ganzakenny2006boo@gmail.com` at that inspection. The existing account already had an active `super_admin` row before the proposed migration. The migration will temporarily make it inactive until the first-login password change is completed. No account, role, password, or production policy was changed during preparation.

After the migration is approved and applied:
1. The existing allowlisted account is retained and flagged to change its password.
2. After the existing administrator completes password setup and regains dashboard access, invite the second address through the administrator dashboard or Supabase Auth Dashboard. The database trigger grants its role only because the account was invited and its email exactly matches the allowlist.
3. Both recipients set private passwords through the secure setup flow.
4. Confirm each can reach the administrator workspace after password setup.
5. Confirm a normal citizen, provider, and any other Auth identity cannot resolve as an administrator. These negative API tests must be performed in a controlled environment before launch.

## Deployment and approval boundary

The migration and both Edge Functions are repository changes only. Before production activation, the owner must review and approve the migration, deploy the two Edge Functions, configure the Auth redirect URL and allowed redirect list, and send the second Auth invitation. No production migration, account creation, password update, invitation, deployment, or policy change has been performed by this development work.

The two Edge Functions are explicitly configured with `verify_jwt = true` in `supabase/config.toml`. Keep JWT verification enabled when deploying either function.
