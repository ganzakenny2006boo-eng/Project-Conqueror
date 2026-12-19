-- Private evidence uploads for Support Provider applications.
-- Prepared on the feature branch only. Do not apply to production without owner approval.
-- Files are private, limited to verification evidence, and visible only to the
-- owning applicant while pending and authorised provider reviewers.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'provider-application-evidence',
  'provider-application-evidence',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists provider_application_evidence_insert_own_pending
  on storage.objects;
create policy provider_application_evidence_insert_own_pending
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'provider-application-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] is not null
    and (storage.extension(name)) in ('pdf', 'jpg', 'jpeg', 'png')
    and exists (
      select 1
      from public.provider_applications pa
      where pa.id::text = (storage.foldername(name))[2]
        and pa.applicant_user_id = (select auth.uid())
        and pa.application_status = 'pending'
    )
  );

drop policy if exists provider_application_evidence_read_own_or_reviewer
  on storage.objects;
create policy provider_application_evidence_read_own_or_reviewer
  on storage.objects for select to authenticated
  using (
    bucket_id = 'provider-application-evidence'
    and (
      (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (
          select 1
          from public.provider_applications pa
          where pa.id::text = (storage.foldername(name))[2]
            and pa.applicant_user_id = (select auth.uid())
        )
      )
      or exists (
        select 1 from public.admin_members am
        where am.user_id = (select auth.uid())
          and am.active is true
          and am.admin_role in ('super_admin', 'coordinator')
      )
    )
  );

drop policy if exists provider_application_evidence_delete_own_pending
  on storage.objects;
create policy provider_application_evidence_delete_own_pending
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'provider-application-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.provider_applications pa
      where pa.id::text = (storage.foldername(name))[2]
        and pa.applicant_user_id = (select auth.uid())
        and pa.application_status = 'pending'
    )
  );
