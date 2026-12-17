# Provider application workflow — migration review

**Status:** prepared on `feature/testing-readiness-auth-privacy`; not executed against production.

## Database objects

The migration adds `public.provider_applications` with applicant identity, organisation/practitioner details, contact information, optional registration and credential references, review decision, administrator feedback, reviewer identity/time, and the organisation created after approval.

Allowed provider categories are restricted to the two values already accepted by `public.organizations.provider_type`: `institution` and `independent_professional`.

## Access and permissions

- RLS is enabled on the new table.
- Table privileges are revoked from `PUBLIC`, `anon`, and `authenticated`; authenticated users receive SELECT only.
- Applicants can select only their own application rows.
- Active `super_admin` and `coordinator` members can read the review queue.
- There is no direct INSERT, UPDATE, or DELETE permission for browser clients.
- Applicants can read only their own provider-application notification records through a dedicated RLS policy; the policy does not grant access to unrelated account notifications.
- `submit_provider_application` and `review_provider_application` are the only write paths. EXECUTE is revoked from `PUBLIC` and `anon`, and granted to `authenticated`.
- Both functions validate `auth.uid()` and role state internally. They use a fixed `pg_catalog` search path and fully qualified application objects.

## Approval and rejection transaction

A review locks the pending application row. Approval creates the verified organisation, creates the applicant's active `organization_admin` membership, updates the application, writes notifications, and records an audit event in the same database transaction. A failure rolls back the whole operation.

Approval re-checks that the applicant has not gained an active administrator or provider membership while the application was pending. Rejection records feedback and reviewer details and notifies the applicant, but creates neither an organisation nor a provider membership.

Submission notifies active administrators/coordinators and the applicant. Notifications are in-app records; this migration does not claim email or SMS delivery.

## Production review requirements

1. Review the SQL in `supabase/migrations/20261217120000_provider_application_review.sql`.
2. Confirm the production project's Data API exposure configuration. Supabase changed the default for new public tables in 2026; a SQL GRANT does not itself add a table to the Data API's exposed-schema allowlist. Expose `provider_applications` only if the frontend is intended to access it through PostgREST, while retaining the RLS and grants above.
3. Confirm that the project owner approves the migration and its security-definer RPCs before applying it.
4. After approval and execution, test applicant-own-row reads, cross-applicant denial, reviewer queue access, unauthorised RPC denial, successful approval, rejection without membership creation, and notifications/audit writes using controlled test identities.

**Not verified yet:** PostgreSQL execution, PostgREST exposure, RLS integration, notification delivery, and end-to-end browser behaviour. The migration has not been run against production.
