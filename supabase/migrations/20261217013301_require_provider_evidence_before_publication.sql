-- Require uploaded verification evidence before public provider publication.
-- This migration is prepared only; production remains unchanged until approved.

create or replace function public.publish_verified_provider_application(
  p_application_id uuid,
  p_verification_notes text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_application public.provider_applications%rowtype;
  v_evidence_prefix text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id and am.active is true
      and am.admin_role in ('super_admin', 'coordinator')
  ) then
    raise exception 'An active authorised provider reviewer is required.';
  end if;

  if p_verification_notes is null
    or char_length(btrim(p_verification_notes)) < 10
    or char_length(btrim(p_verification_notes)) > 2000 then
    raise exception 'Verification notes of 10 to 2000 characters are required.';
  end if;

  select * into v_application
  from public.provider_applications
  where id = p_application_id
  for update;

  if not found or v_application.application_status <> 'approved'
    or v_application.organization_id is null then
    raise exception 'Only an approved provider application can be published.';
  end if;

  if v_application.publicly_listed_at is not null then
    raise exception 'This provider is already publicly listed.';
  end if;

  v_evidence_prefix := v_application.applicant_user_id::text || '/' || v_application.id::text || '/';
  if not exists (
    select 1 from storage.objects so
    where so.bucket_id = 'provider-application-evidence'
      and left(so.name, char_length(v_evidence_prefix)) = v_evidence_prefix
  ) then
    raise exception 'At least one private verification document must be uploaded before publication.';
  end if;

  update public.organizations
  set verified = true
  where id = v_application.organization_id;

  if not found then
    raise exception 'The approved organisation record could not be found.';
  end if;

  update public.provider_applications
  set publicly_listed_at = now(), updated_at = now()
  where id = p_application_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_application_published', 'provider_application', p_application_id,
    jsonb_build_object('organization_id', v_application.organization_id,
      'verification_notes', btrim(p_verification_notes),
      'evidence_document_count', (
        select count(*) from storage.objects so
        where so.bucket_id = 'provider-application-evidence'
          and left(so.name, char_length(v_evidence_prefix)) = v_evidence_prefix
      )));

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_application.applicant_user_id, 'provider_application_published',
    'Support Provider directory listing published',
    'Your Support Provider profile has passed the separate verification review and is now publicly listed.',
    'in_app', 'pending'
  );

  return v_application.organization_id;
end;
$function$;

revoke all on function public.publish_verified_provider_application(uuid,text) from public, anon;
grant execute on function public.publish_verified_provider_application(uuid,text) to authenticated;
