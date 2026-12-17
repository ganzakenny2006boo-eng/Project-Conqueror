# Support Provider staff invitations

Migration `20261217190000_provider_staff_invitations.sql` adds a private, time-limited invitation workflow. It is prepared on the feature branch and has not been applied to production.

## Invitation rules

- Only an active `organization_admin` for the specified organisation can invite team members.
- Invitable roles are limited to `doctor` and `staff`. This flow cannot create another organisation administrator.
- Invitations expire after 14 days.
- A pending invitation does not create active organisation access.
- The invited person must sign in with the invited email identity, have a confirmed email, and explicitly accept.
- Acceptance creates or reactivates only that person's membership in the named organisation.
- The recipient can decline; the organisation can cancel a pending invitation.
- Invitation records are held in the non-public `private.organization_staff_invitations` table with RLS enabled and no API-role table grants.

## Delivery

The `invite-provider-staff` Edge Function verifies the caller's session, then calls the database RPC. The RPC independently verifies the caller's active organisation-admin membership and creates the private invitation record.

- If the email already belongs to a Supabase Auth user, the recipient receives an in-app notification and can review the invitation from the shared **Invitations** navigation link. No external email is claimed in this case.
- If no Auth user exists, the Edge Function sends a Supabase Auth invitation email. An Auth trigger attaches all matching pending invitations to the new invited identity and requires a private password to be set before acceptance. Public self-signup does not attach an invitation.
- New invited users must confirm their email, set a password through `complete-provider-staff-password-setup`, sign in again, and explicitly accept from `/provider/invitations`.
- Existing Auth users retain their existing sign-in method and can review/accept the in-app invitation without resetting their password.

The `invite-provider-staff` and `complete-provider-staff-password-setup` Edge Functions require JWT verification enabled in `supabase/config.toml`. The invitation function requires `PROVIDER_STAFF_INVITE_REDIRECT_URL` to be set to the deployed application's `/provider/invitations` route and included in Supabase Auth's allowed redirect URLs. The password-setup function changes the password and clears the trusted Auth metadata flag server-side; the database refuses invitation acceptance while that flag remains set.

## Privacy and audit

Only organisation administrators can list their organisation's pending invitations. An invited user can list only invitations linked to their own confirmed Auth identity. Invitation status changes are performed through narrow RPCs, and creation/acceptance writes audit records. No provider staff account is activated merely because an invitation email was sent.

## Launch sequence

1. Review and approve the migration.
2. Apply it to production only after explicit owner approval.
3. Deploy `invite-provider-staff` with JWT verification enabled.
4. Set `PROVIDER_STAFF_INVITE_REDIRECT_URL` and allow the URL in Supabase Auth.
5. Test new-user email invitation, existing-user in-app invitation, acceptance, decline, cancellation, expiry and cross-organisation denial using controlled test accounts.
