# Provider application workflow — migration review

**Status:** prepared on `feature/testing-readiness-auth-privacy`; not executed against production.

## Database objects

The migration adds `public.provider_applications` with applicant identity, organisation/practitioner details, contact information, optional registration and credential references, review decision, administrator feedback, reviewer identity/time, and the organisation created after approval.

Allowed provider categories are restricted to the two values already accepted by `public.organizations.provider_type`: `institution` and `independent_professional`. Institution applications must provide an organisation registration reference; independent-professional applications must provide a professional credential reference. These are applicant-supplied references and still require administrator verification; they are not proof of authenticity by themselves.

## Access and permissions

- RLS is enabled on the new table.
- Table privileges are revoked from `PUBLIC`, `anon`, and `authenticated`; authenticated users receive SELECT only.
- Applicants can select only their own application rows.
- Active `super_admin` and `coordinator` members can read the review queue.
- There is no direct INSERT, UPDATE, or DELETE permission for browser clients.
- Applicants can read only their own provider-application notification records through a dedicated RLS policy; the policy does not grant access to unrelated account notifications.
- `submit_provider_application`, `review_provider_application`, and `publish_verified_provider_application` are controlled write paths. EXECUTE is revoked from `PUBLIC` and `anon`, and granted to `authenticated`.
- Both functions validate `auth.uid()` and role state internally. They use a fixed `pg_catalog` search path and fully qualified application objects.

## Approval and rejection transaction

A review locks the pending application row. Approval creates an organisation with `verified=false`, creates the applicant's active `organization_admin` membership, updates the application, writes notifications, and records an audit event in the same database transaction. The provider can use its private dashboard after approval, but is not yet publicly listed. A failure rolls back the whole operation.

Approval re-checks that the applicant has not gained an active administrator or provider membership while the application was pending. Rejection records feedback and reviewer details and notifies the applicant, but creates neither an organisation nor a provider membership.

A separate `publish_verified_provider_application` RPC is available only to active Super Administrators and Coordinators. It requires verification notes, locks the approved application, changes the organisation to `verified=true`, records publication time, writes an audit event, and notifies the applicant atomically. Only then does the existing public directory query include the organisation. Submission, approval, rejection, and publication notifications are in-app records; this migration does not claim email or SMS delivery.

## Private verification evidence

The follow-up migrations `20261217140000_provider_application_private_evidence.sql` and `20261217150000_require_provider_evidence_before_publication.sql` add a private Supabase Storage bucket for provider evidence. Files are limited to PDF, JPEG, and PNG, with a 10 MB per-file limit. Object paths are scoped to the authenticated applicant and application ID. Storage RLS permits applicants to upload and read evidence for their own pending application, and permits only active Super Administrators and Coordinators to read evidence for review. Applicants cannot overwrite files; they can remove their own files while the application is pending. The browser receives a 60-second signed URL only after the storage read policy permits access.

## Notification read receipts

The follow-up migration `20261217170000_mark_own_notifications_read.sql` adds a narrow RPC for signed-in users to mark their own account or citizen notification as read. The function accepts a notification ID and a fixed notification kind, and updates only a row whose recipient matches `auth.uid()`. It does not provide notification creation, deletion, bulk updates, or access to another account's records. Citizen, provider, and administrator dashboards use the RPC for their read-receipt controls.

## Provider service directory management

The follow-up migration `20261217160000_provider_service_management.sql` adds `save_provider_service`, a fixed-search-path SECURITY DEFINER RPC. Only an active `organization_admin` membership for the specified organisation can create, edit, activate, or deactivate that organisation's service records. The function validates field lengths, prevents cross-organisation edits, and writes an audit event. Provider members retain read-only access to service records; browser clients receive no direct write grant. Services belonging to an organisation that has not passed the separate public verification step remain hidden from public directory queries even when marked active.

The public publication RPC now refuses to publish an approved provider unless at least one evidence object exists for that exact applicant/application path. It records the evidence-object count in the audit event. The UI also withholds the publication action until evidence is present. Uploads are verification material only: administrators must still independently check the issuing authority and record meaningful verification notes. File upload does not itself prove a licence, registration, or qualification is authentic.

## Production review requirements

1. Review the SQL in `supabase/migrations/20261217120000_provider_application_review.sql`, `20261217140000_provider_application_private_evidence.sql`, `20261217150000_require_provider_evidence_before_publication.sql`,  `20261217160000_provider_service_management.sql`, and `20261217170000_mark_own_notifications_read.sql`.
2. Confirm the production project's Data API exposure configuration. Supabase changed the default for new public tables in 2026; a SQL GRANT does not itself add a table to the Data API's exposed-schema allowlist. Expose `provider_applications` only if the frontend is intended to access it through PostgREST, while retaining the RLS and grants above.
3. Confirm that the project owner approves the migration and its security-definer RPCs before applying it.
4. After approval and execution, test private storage bucket creation, file-size and MIME restrictions, applicant-only uploads, reviewer-only access, signed URL expiry, evidence-required publication, organisation-admin-only service creation and updates, cross-organisation update denial, applicant-own-row reads, cross-applicant denial, reviewer queue access, unauthorised RPC denial, successful approval, rejection without membership creation, and notifications/audit writes using controlled test identities.

**Not verified yet:** PostgreSQL execution, Storage policy integration, provider service RPC execution and audit writes, own-notification read receipt RPC access control, PostgREST exposure, RLS integration, signed URL behaviour, notification delivery, and end-to-end browser behaviour. The migration has not been run against production.
