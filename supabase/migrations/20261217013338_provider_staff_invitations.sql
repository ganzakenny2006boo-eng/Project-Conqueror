-- Secure Support Provider staff invitations and recipient acceptance.
-- Prepared on the feature branch only; not applied to production.

begin;

create table if not exists private.organization_staff_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  invited_user_id uuid references auth.users(id) on delete set null,
  member_role text not null check (member_role in ('doctor','staff')),
  invited_by uuid not null references auth.users(id),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  constraint organization_staff_invitation_email_lowercase check (email = lower(btrim(email)))
);

create index if not exists idx_provider_staff_invites_email_pending
  on private.organization_staff_invitations(email, status, expires_at);
create index if not exists idx_provider_staff_invites_user_pending
  on private.organization_staff_invitations(invited_user_id, status, expires_at);
create index if not exists idx_provider_staff_invites_org_pending
  on private.organization_staff_invitations(organization_id, status, created_at desc);
create unique index if not exists uq_provider_staff_invitation_pending_email
  on private.organization_staff_invitations(organization_id, email)
  where status = 'pending';

alter table private.organization_staff_invitations enable row level security;
revoke all on table private.organization_staff_invitations from public, anon, authenticated, service_role;

create or replace function public.create_provider_staff_invitation(
  p_organization_id uuid,
  p_email text,
  p_member_role text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_existing_user_id uuid;
  v_invitation_id uuid;
begin
  if v_user_id is null or p_organization_id is null then
    raise exception 'Sign in and an organisation are required.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = p_organization_id
      and om.user_id = v_user_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'Only an active organisation administrator can invite staff.';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(v_email) > 254 then
    raise exception 'Enter a valid staff email address.';
  end if;

  if p_member_role is null or p_member_role not in ('doctor','staff') then
    raise exception 'Choose an allowed Support Provider staff role.';
  end if;

  if exists (
    select 1 from public.organization_members om
    join auth.users u on u.id = om.user_id
    where om.organization_id = p_organization_id
      and lower(u.email) = v_email
      and om.active is true
  ) then
    raise exception 'This person is already an active member of the organisation.';
  end if;

  update private.organization_staff_invitations
  set status = 'expired'
  where organization_id = p_organization_id
    and email = v_email
    and status = 'pending'
    and expires_at <= now();

  if exists (
    select 1 from private.organization_staff_invitations i
    where i.organization_id = p_organization_id
      and i.email = v_email
      and i.status = 'pending'
      and i.expires_at > now()
  ) then
    raise exception 'A pending invitation already exists for this email.';
  end if;

  select u.id into v_existing_user_id
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  insert into private.organization_staff_invitations (
    organization_id, email, invited_user_id, member_role, invited_by
  ) values (
    p_organization_id, v_email, v_existing_user_id, p_member_role, v_user_id
  ) returning id into v_invitation_id;

  if v_existing_user_id is not null then
    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      v_existing_user_id, 'provider_staff_invitation',
      'Support Provider staff invitation',
      'A Support Provider organisation has invited you to join its team. Sign in to review the invitation.',
      'in_app', 'pending'
    );
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_staff_invitation_created', 'organization_staff_invitation',
    v_invitation_id,
    jsonb_build_object('organization_id', p_organization_id, 'email', v_email, 'member_role', p_member_role));

  return jsonb_build_object(
    'invitation_id', v_invitation_id,
    'existing_user', v_existing_user_id is not null
  );
end;
$function$;

create or replace function public.cancel_provider_staff_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_email text;
begin
  select i.organization_id, i.email into v_organization_id, v_email
  from private.organization_staff_invitations i
  where i.id = p_invitation_id and i.status = 'pending'
  for update;

  if not found then return false; end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = v_organization_id
      and om.user_id = v_user_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'Only an active organisation administrator can cancel invitations.';
  end if;

  update private.organization_staff_invitations
  set status = 'cancelled'
  where id = p_invitation_id and status = 'pending';

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_staff_invitation_cancelled', 'organization_staff_invitation',
    p_invitation_id, jsonb_build_object('organization_id', v_organization_id, 'email', v_email));

  return true;
end;
$function$;

create or replace function public.get_provider_org_staff_invitations(p_organization_id uuid)
returns table (
  id uuid,
  email text,
  member_role text,
  created_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select i.id, i.email, i.member_role, i.created_at, i.expires_at
  from private.organization_staff_invitations i
  where i.organization_id = p_organization_id
    and i.status = 'pending'
    and i.expires_at > now()
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = p_organization_id
        and om.user_id = (select auth.uid())
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  order by i.created_at desc;
$function$;

create or replace function public.get_my_provider_staff_invitations()
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  member_role text,
  created_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select i.id, i.organization_id, o.name, i.member_role, i.created_at, i.expires_at
  from private.organization_staff_invitations i
  join public.organizations o on o.id = i.organization_id
  join auth.users u on u.id = (select auth.uid())
  where i.invited_user_id = u.id
    and i.email = lower(u.email)
    and i.status = 'pending'
    and i.expires_at > now()
    and u.email_confirmed_at is not null
  order by i.created_at desc;
$function$;

create or replace function public.has_my_provider_staff_invitations()
returns boolean
language plpgsql
volatile
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_has_pending boolean;
  v_email_confirmed boolean;
begin
  if v_user_id is null then return false; end if;

  select exists (
    select 1
    from private.organization_staff_invitations i
    join auth.users u on u.id = v_user_id
    where i.invited_user_id = u.id
      and i.email = lower(u.email)
      and i.status = 'pending'
      and i.expires_at > now()
  ) into v_has_pending;

  if not v_has_pending then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('must_set_provider_password', false)
    where id = v_user_id
      and raw_app_meta_data ->> 'must_set_provider_password' = 'true';
    return false;
  end if;

  select email_confirmed_at is not null into v_email_confirmed
  from auth.users where id = v_user_id;

  return coalesce(v_email_confirmed, false);
end;
$function$;

create or replace function public.accept_provider_staff_invitation(p_invitation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_invitation private.organization_staff_invitations%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in to accept this invitation.'; end if;

  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_user_id and u.email_confirmed_at is not null;

  if v_email is null then raise exception 'Confirm your email address before accepting this invitation.'; end if;

  if exists (
    select 1 from auth.users u
    where u.id = v_user_id
      and u.raw_app_meta_data ->> 'must_set_provider_password' = 'true'
  ) then
    raise exception 'Set your account password before accepting this provider invitation.';
  end if;

  select * into v_invitation
  from private.organization_staff_invitations i
  where i.id = p_invitation_id
    and i.invited_user_id = v_user_id
    and i.email = v_email
    and i.status = 'pending'
    and i.expires_at > now()
  for update;

  if not found then raise exception 'This invitation is unavailable or has expired.'; end if;

  insert into public.organization_members (organization_id, user_id, member_role, active)
  values (v_invitation.organization_id, v_user_id, v_invitation.member_role, true)
  on conflict (organization_id, user_id) do update
    set member_role = excluded.member_role, active = true;

  update private.organization_staff_invitations
  set status = 'accepted', accepted_at = now()
  where id = p_invitation_id;

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  )
  select om.user_id, 'provider_staff_invitation_accepted',
    'Support Provider invitation accepted',
    'A team member has accepted your organisation invitation.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_invitation.organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_staff_invitation_accepted', 'organization_staff_invitation',
    p_invitation_id, jsonb_build_object('organization_id', v_invitation.organization_id));

  return v_invitation.organization_id;
end;
$function$;

create or replace function public.decline_provider_staff_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_invitation private.organization_staff_invitations%rowtype;
begin
  select i.* into v_invitation
  from private.organization_staff_invitations i
  join auth.users u on u.id = v_user_id and lower(u.email) = i.email and u.email_confirmed_at is not null
  where i.id = p_invitation_id
    and i.invited_user_id = v_user_id
    and i.status = 'pending'
    and i.expires_at > now()
  for update;

  if not found then return false; end if;

  update private.organization_staff_invitations
  set status = 'declined'
  where id = p_invitation_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_staff_invitation_declined', 'organization_staff_invitation',
    p_invitation_id, jsonb_build_object('organization_id', v_invitation.organization_id));

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  )
  select om.user_id, 'provider_staff_invitation_declined',
    'Support Provider invitation declined',
    'An invited person declined the organisation invitation.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_invitation.organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  return true;
end;
$function$;

create or replace function private.attach_pending_provider_staff_invitation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_invitation private.organization_staff_invitations%rowtype;
  v_attached boolean := false;
begin
  if new.invited_at is not null then
  for v_invitation in
    select * from private.organization_staff_invitations i
    where i.email = lower(btrim(new.email))
      and i.invited_user_id is null
      and i.status = 'pending'
      and i.expires_at > now()
    order by i.created_at desc
    for update
  loop
    update private.organization_staff_invitations
    set invited_user_id = new.id
    where id = v_invitation.id;
    v_attached := true;

    insert into public.account_notifications (
      recipient_user_id, notification_type, title, message, channel, delivery_status
    ) values (
      new.id, 'provider_staff_invitation',
      'Support Provider staff invitation',
      'A Support Provider organisation has invited you to join its team. Sign in to review the invitation.',
      'in_app', 'pending'
    );
  end loop;
  if v_attached then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('must_set_provider_password', true)
    where id = new.id;
  end if;
  end if;
  return new;
end;
$function$;


revoke all on function public.create_provider_staff_invitation(uuid,text,text) from public, anon;
revoke all on function public.cancel_provider_staff_invitation(uuid) from public, anon;
revoke all on function public.get_provider_org_staff_invitations(uuid) from public, anon;
revoke all on function public.get_my_provider_staff_invitations() from public, anon;
revoke all on function public.has_my_provider_staff_invitations() from public, anon;
revoke all on function public.accept_provider_staff_invitation(uuid) from public, anon;
revoke all on function public.decline_provider_staff_invitation(uuid) from public, anon;
grant execute on function public.create_provider_staff_invitation(uuid,text,text) to authenticated;
grant execute on function public.cancel_provider_staff_invitation(uuid) to authenticated;
grant execute on function public.get_provider_org_staff_invitations(uuid) to authenticated;
grant execute on function public.get_my_provider_staff_invitations() to authenticated;
grant execute on function public.has_my_provider_staff_invitations() to authenticated;
grant execute on function public.accept_provider_staff_invitation(uuid) to authenticated;
grant execute on function public.decline_provider_staff_invitation(uuid) to authenticated;
revoke all on function private.attach_pending_provider_staff_invitation() from public, anon, authenticated;

commit;
