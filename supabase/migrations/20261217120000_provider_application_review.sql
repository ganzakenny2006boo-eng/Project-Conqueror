-- Provider application and administrator verification workflow.
-- Prepared on the feature branch only. NOT applied to production.
-- Applications remain private; public provider records and provider memberships
-- are created only after an authorised administrator approves an application.

create table if not exists public.provider_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid not null references auth.users(id) on delete cascade,
  organization_name text not null,
  provider_type text not null check (provider_type in ('institution', 'independent_professional')),
  contact_email text not null,
  phone text not null,
  website text,
  address text not null,
  description text not null,
  registration_reference text,
  professional_credential_reference text,
  application_status text not null default 'pending'
    check (application_status in ('pending', 'approved', 'rejected')),
  review_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  organization_id uuid references public.organizations(id),
  publicly_listed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_applications_name_length check (char_length(btrim(organization_name)) between 2 and 180),
  constraint provider_applications_type_length check (char_length(btrim(provider_type)) between 2 and 80),
  constraint provider_applications_email_length check (char_length(btrim(contact_email)) between 5 and 254),
  constraint provider_applications_phone_length check (char_length(btrim(phone)) between 6 and 40),
  constraint provider_applications_address_length check (char_length(btrim(address)) between 3 and 300),
  constraint provider_applications_description_length check (char_length(btrim(description)) between 20 and 3000),
  constraint provider_applications_verification_reference check (
    (provider_type = 'institution' and nullif(btrim(registration_reference), '') is not null)
    or (provider_type = 'independent_professional' and nullif(btrim(professional_credential_reference), '') is not null)
  ),
  constraint provider_applications_review_consistency check (
    (application_status = 'pending' and reviewed_by is null and reviewed_at is null and organization_id is null)
    or (application_status = 'approved' and reviewed_by is not null and reviewed_at is not null and organization_id is not null)
    or (application_status = 'rejected' and reviewed_by is not null and reviewed_at is not null and organization_id is null)
  )
);

create unique index if not exists provider_applications_one_pending_per_user
  on public.provider_applications(applicant_user_id)
  where application_status = 'pending';

create index if not exists provider_applications_review_queue_idx
  on public.provider_applications(application_status, created_at desc);

alter table public.provider_applications enable row level security;

revoke all on table public.provider_applications from public, anon, authenticated;
grant select on table public.provider_applications to authenticated;

create policy provider_applicants_read_own_application
  on public.provider_applications for select to authenticated
  using (applicant_user_id = (select auth.uid()));

create policy provider_reviewers_read_applications
  on public.provider_applications for select to authenticated
  using (exists (
    select 1 from public.admin_members am
    where am.user_id = (select auth.uid())
      and am.active is true
      and am.admin_role in ('super_admin', 'coordinator')
  ));

create or replace function public.submit_provider_application(
  p_organization_name text,
  p_provider_type text,
  p_contact_email text,
  p_phone text,
  p_website text,
  p_address text,
  p_description text,
  p_registration_reference text default null,
  p_professional_credential_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_application_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in before submitting a Support Provider application.';
  end if;

  if exists (select 1 from public.organization_members om where om.user_id = v_user_id and om.active is true) then
    raise exception 'This account already has an active Support Provider membership.';
  end if;

  if exists (select 1 from public.admin_members am where am.user_id = v_user_id and am.active is true) then
    raise exception 'Administrator accounts cannot submit Support Provider applications.';
  end if;

  if p_organization_name is null or char_length(btrim(p_organization_name)) not between 2 and 180
    or p_provider_type is null or char_length(btrim(p_provider_type)) not between 2 and 80
    or p_contact_email is null or char_length(btrim(p_contact_email)) not between 5 and 254
    or p_phone is null or char_length(btrim(p_phone)) not between 6 and 40
    or p_address is null or char_length(btrim(p_address)) not between 3 and 300
    or p_description is null or char_length(btrim(p_description)) not between 20 and 3000 then
    raise exception 'Complete all required fields using the stated length limits.';
  end if;

  if (p_provider_type = 'institution' and nullif(btrim(p_registration_reference), '') is null)
    or (p_provider_type = 'independent_professional' and nullif(btrim(p_professional_credential_reference), '') is null) then
    raise exception 'Provide the institution registration reference or professional credential reference required for this provider category.';
  end if;

  if p_website is not null and (char_length(btrim(p_website)) > 300 or p_website !~* '^https?://') then
    raise exception 'Website must begin with https:// or http:// and be no longer than 300 characters.';
  end if;

  insert into public.provider_applications (
    applicant_user_id, organization_name, provider_type, contact_email,
    phone, website, address, description, registration_reference,
    professional_credential_reference
  ) values (
    v_user_id, btrim(p_organization_name), btrim(p_provider_type),
    lower(btrim(p_contact_email)), btrim(p_phone), nullif(btrim(p_website), ''),
    btrim(p_address), btrim(p_description),
    nullif(btrim(p_registration_reference), ''),
    nullif(btrim(p_professional_credential_reference), '')
  )
  returning id into v_application_id;

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  )
  select am.user_id, 'provider_application_submitted',
    'New Support Provider application',
    'A Support Provider application is awaiting administrator review.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true and am.admin_role in ('super_admin', 'coordinator');

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, 'provider_application_received',
    'Support Provider application received',
    'Your application has been received and is awaiting administrator review.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_application_submitted', 'provider_application', v_application_id,
    jsonb_build_object('provider_type', btrim(p_provider_type)));

  return v_application_id;
end;
$function$;

revoke all on function public.submit_provider_application(text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.submit_provider_application(text,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.review_provider_application(
  p_application_id uuid,
  p_decision text,
  p_review_notes text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_application public.provider_applications%rowtype;
  v_organization_id uuid;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id and am.active is true
      and am.admin_role in ('super_admin', 'coordinator')
  ) then
    raise exception 'An active authorised provider reviewer is required.';
  end if;

  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approve or reject.';
  end if;

  if p_review_notes is null or char_length(btrim(p_review_notes)) < 10
    or char_length(btrim(p_review_notes)) > 2000 then
    raise exception 'A review note of 10 to 2000 characters is required.';
  end if;

  select * into v_application
  from public.provider_applications
  where id = p_application_id
  for update;

  if not found or v_application.application_status <> 'pending' then
    raise exception 'This application is not awaiting review.';
  end if;

  if p_decision = 'approved' then
    -- Re-check role state at decision time: an applicant may have gained another
    -- privileged role while the application was waiting for review.
    if exists (
      select 1 from public.admin_members am
      where am.user_id = v_application.applicant_user_id and am.active is true
    ) or exists (
      select 1 from public.organization_members om
      where om.user_id = v_application.applicant_user_id and om.active is true
    ) then
      raise exception 'Applicant already has an active privileged membership.';
    end if;

    insert into public.organizations (
      name, description, email, phone, website, address, verified, provider_type
    ) values (
      v_application.organization_name, v_application.description,
      v_application.contact_email, v_application.phone, v_application.website,
      v_application.address, false, v_application.provider_type
    )
    returning id into v_organization_id;

    insert into public.organization_members (organization_id, user_id, member_role, active)
    values (v_organization_id, v_application.applicant_user_id, 'organization_admin', true);

    update public.provider_applications
    set application_status = 'approved', review_notes = btrim(p_review_notes),
        reviewed_by = v_user_id, reviewed_at = now(),
        organization_id = v_organization_id, updated_at = now()
    where id = p_application_id;

    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      v_application.applicant_user_id, 'provider_application_approved',
      'Support Provider application approved',
      'Your application has been approved and your Support Provider account is now active. Public directory listing is pending a separate verification decision.',
      'in_app', 'pending'
    );
  else
    update public.provider_applications
    set application_status = 'rejected', review_notes = btrim(p_review_notes),
        reviewed_by = v_user_id, reviewed_at = now(), updated_at = now()
    where id = p_application_id;

    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      v_application.applicant_user_id, 'provider_application_rejected',
      'Support Provider application update',
      'Your application was not approved. Sign in to review the administrator feedback.',
      'in_app', 'pending'
    );
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_application_' || p_decision, 'provider_application', p_application_id,
    jsonb_build_object('organization_id', v_organization_id));

  return v_organization_id;
end;
$function$;

revoke all on function public.review_provider_application(uuid,text,text) from public, anon;
grant execute on function public.review_provider_application(uuid,text,text) to authenticated;

-- Applicants have no provider membership while their application is pending or
-- rejected. Allow them to read only their own provider-application notices.
drop policy if exists provider_applicants_read_own_application_notifications
  on public.account_notifications;
create policy provider_applicants_read_own_application_notifications
  on public.account_notifications for select to authenticated
  using (
    recipient_user_id = (select auth.uid())
    and notification_type in (
      'provider_application_received',
      'provider_application_approved',
      'provider_application_rejected'
    )
    and exists (
      select 1 from public.provider_applications pa
      where pa.applicant_user_id = (select auth.uid())
    )
  );


-- Public listing is a separate decision from account approval. An approved
-- provider can use the private dashboard while remaining absent from the
-- public directory until an authorised reviewer verifies and publishes it.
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
      'verification_notes', btrim(p_verification_notes)));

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
