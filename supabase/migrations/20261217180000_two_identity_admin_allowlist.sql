-- Project Conqueror: exact two-identity administrator allowlist.
-- PREPARED ONLY. Do not apply to production without explicit owner approval.
-- No passwords or password hashes are stored by this migration.

begin;

create table if not exists private.admin_email_allowlist (
  email text primary key,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  constraint admin_email_allowlist_lowercase check (email = lower(btrim(email)))
);

alter table private.admin_email_allowlist enable row level security;
alter table public.admin_members add column if not exists must_change_password boolean not null default false;
revoke all on table private.admin_email_allowlist from public, anon, authenticated, service_role;

insert into private.admin_email_allowlist (email, enabled)
values
  ('ganzakenny2006boo@gmail.com', true),
  ('lobbyq42@gmail.com', true)
on conflict (email) do update set enabled = true;

-- This helper is deliberately in the non-exposed private schema.
-- It trusts neither user-editable user_metadata nor frontend role claims.
create or replace function private.is_authorized_admin(p_allowed_roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1
    from auth.users u
    join private.admin_email_allowlist allowlist
      on allowlist.email = lower(btrim(u.email))
     and allowlist.enabled is true
    join public.admin_members am
      on am.user_id = u.id
     and am.active is true
     and am.must_change_password is false
    where u.id = (select auth.uid())
      and coalesce(u.raw_app_meta_data ->> 'must_change_password', 'false') <> 'true'
      and (p_allowed_roles is null or am.admin_role = any(p_allowed_roles))
  );
$function$;

revoke all on function private.is_authorized_admin(text[]) from public, anon, authenticated;
grant execute on function private.is_authorized_admin(text[]) to postgres, authenticated;

-- The public RPC returns only the caller's own allowlisted administrator status.
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select private.is_authorized_admin(null::text[]);
$function$;

revoke all on function public.is_active_admin() from public, anon;
grant execute on function public.is_active_admin() to authenticated;

-- Only the two allowlisted Auth identities may hold an admin_members row.
-- This protects existing SECURITY DEFINER workflows that check this table directly.
create or replace function private.guard_admin_members_allowlist()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_email text;
  v_requires_password_change boolean;
begin
  select lower(btrim(u.email)), u.raw_app_meta_data ->> 'must_change_password' = 'true'
    into v_email, v_requires_password_change
  from auth.users u
  where u.id = new.user_id;

  if v_email is null then
    raise exception 'Administrator identity must exist in Supabase Auth.';
  end if;

  if (tg_op = 'INSERT' or new.active is true or new.must_change_password is true) and not exists (
    select 1 from private.admin_email_allowlist a
    where a.email = v_email and a.enabled is true
  ) then
    raise exception 'This identity is not authorised for Project Conqueror administrator access.';
  end if;

  if exists (
    select 1 from private.admin_email_allowlist a
    where a.email = v_email and a.enabled is true
  ) and new.admin_role <> 'super_admin' then
    raise exception 'The two authorised Project Conqueror administrators must retain the super_admin role.';
  end if;

  if new.must_change_password is true and new.active is true then
    raise exception 'Administrator access must remain inactive until the initial password is changed.';
  end if;

  if coalesce(v_requires_password_change, false)
     and (new.active is true or new.must_change_password is false) then
    raise exception 'The Auth password setup requirement must be completed before administrator membership can be activated.';
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_admin_members_allowlist on public.admin_members;
create trigger guard_admin_members_allowlist
before insert or update of user_id, active, admin_role, must_change_password
on public.admin_members
for each row execute function private.guard_admin_members_allowlist();

-- An allowlisted administrator's email is the identity anchor and cannot be
-- changed through the normal Auth email-change flow.
create or replace function private.prevent_allowlisted_admin_email_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if lower(coalesce(old.email, '')) <> lower(coalesce(new.email, '')) and (
    exists (
      select 1 from public.admin_members am
      where am.user_id = old.id and am.active is true
    ) and exists (
      select 1 from private.admin_email_allowlist a
      where a.email = lower(btrim(old.email)) and a.enabled is true
    )
    or exists (
      select 1 from private.admin_email_allowlist a
      where a.email = lower(btrim(new.email)) and a.enabled is true
    )
  ) then
    raise exception 'The two authorised administrator email identities are reserved and cannot be changed or claimed through email update.';
  end if;
  return new;
end;
$function$;

drop trigger if exists prevent_allowlisted_admin_email_change on auth.users;
create trigger prevent_allowlisted_admin_email_change
before update of email on auth.users
for each row execute function private.prevent_allowlisted_admin_email_change();

-- Existing allowlisted accounts are retained and set to Super Administrator.
-- Accounts not on the allowlist are deactivated, never deleted.
update public.admin_members am
set active = false, must_change_password = false
where not exists (
  select 1
  from auth.users u
  join private.admin_email_allowlist a
    on a.email = lower(btrim(u.email)) and a.enabled is true
  where u.id = am.user_id
);

insert into public.admin_members (user_id, admin_role, active, must_change_password)
select u.id, 'super_admin', false, true
from auth.users u
join private.admin_email_allowlist a
  on a.email = lower(btrim(u.email)) and a.enabled is true
on conflict (user_id) do update
set admin_role = 'super_admin', active = false, must_change_password = true;

-- Require a password reset for all existing allowlisted admins.
update auth.users u
set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('must_change_password', true, 'password_setup_from_invite', false)
from private.admin_email_allowlist a
where a.email = lower(btrim(u.email))
  and a.enabled is true;

-- A future allowlisted administrator is provisioned only through a Supabase
-- Auth invitation (invited_at is set). Ordinary public signup never grants admin.
create or replace function private.provision_invited_allowlisted_admin()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if exists (
    select 1 from private.admin_email_allowlist a
    where a.email = lower(btrim(new.email)) and a.enabled is true
  ) then
    if new.invited_at is null then
      raise exception 'This administrator email is reserved for an authorised Supabase invitation.';
    end if;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('must_change_password', true, 'password_setup_from_invite', true)
    where id = new.id;

    insert into public.admin_members (user_id, admin_role, active, must_change_password)
    values (new.id, 'super_admin', false, true)
    on conflict (user_id) do update
      set admin_role = 'super_admin', active = false, must_change_password = true;
  end if;
  return new;
end;
$function$;

drop trigger if exists provision_invited_allowlisted_admin on auth.users;
create trigger provision_invited_allowlisted_admin
after insert on auth.users
for each row execute function private.provision_invited_allowlisted_admin();

revoke all on function private.guard_admin_members_allowlist() from public, anon, authenticated;
revoke all on function private.prevent_allowlisted_admin_email_change() from public, anon, authenticated;
revoke all on function private.provision_invited_allowlisted_admin() from public, anon, authenticated;

-- During initial password setup the identity is recognised for the forced
-- setup screen, but is not an active administrator for any privileged API.
create or replace function public.is_allowlisted_admin_identity()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1
    from auth.users u
    join private.admin_email_allowlist a
      on a.email = lower(btrim(u.email)) and a.enabled is true
    join public.admin_members am
      on am.user_id = u.id
     and am.must_change_password is true
     and am.active is false
    where u.id = (select auth.uid())
      and u.raw_app_meta_data ->> 'must_change_password' = 'true'
  );
$function$;

revoke all on function public.is_allowlisted_admin_identity() from public, anon;
grant execute on function public.is_allowlisted_admin_identity() to authenticated;

-- Only the trusted Auth Admin password-setup operation clears this flag.
-- The Auth metadata update and membership activation happen in one transaction.
create or replace function private.sync_admin_password_setup_state()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if exists (
    select 1 from private.admin_email_allowlist a
    where a.email = lower(btrim(new.email)) and a.enabled is true
  ) then
    if new.raw_app_meta_data ->> 'must_change_password' = 'false' then
      update public.admin_members
      set active = true, must_change_password = false
      where user_id = new.id;
    elsif new.raw_app_meta_data ->> 'must_change_password' = 'true' then
      update public.admin_members
      set active = false, must_change_password = true
      where user_id = new.id;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists sync_admin_password_setup_state on auth.users;
create trigger sync_admin_password_setup_state
after update of raw_app_meta_data on auth.users
for each row execute function private.sync_admin_password_setup_state();

revoke all on function private.sync_admin_password_setup_state() from public, anon, authenticated;

-- The own-membership policy also checks the authoritative allowlist helper.
drop policy if exists authenticated_read_own_active_admin_membership on public.admin_members;
create policy authenticated_read_own_active_admin_membership
on public.admin_members
for select to authenticated
using (
  user_id = (select auth.uid())
  and (
    (active is true and (select public.is_active_admin()))
    or (must_change_password is true and (select public.is_allowlisted_admin_identity()))
  )
);

-- Keep only authorised admins in oversight policies.
drop policy if exists "Oversight administrators read organisations" on public.organizations;
create policy "Oversight administrators read organisations"
on public.organizations for select to authenticated
using ((select private.is_authorized_admin(array['super_admin','auditor'])));

drop policy if exists "Oversight administrators read services" on public.services;
create policy "Oversight administrators read services"
on public.services for select to authenticated
using ((select private.is_authorized_admin(array['super_admin','auditor'])));

drop policy if exists "Oversight administrators read audit logs" on public.audit_logs;
create policy "Oversight administrators read audit logs"
on public.audit_logs for select to authenticated
using ((select private.is_authorized_admin(array['super_admin','auditor'])));

commit;
