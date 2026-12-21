-- Administrator-mediated citizen booking workflow.
-- Citizens submit requests; administrators coordinate with providers and send an offer
-- back to the citizen. Providers do not receive citizen data through this workflow.

begin;

create table if not exists public.booking_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  citizen_id uuid not null references neon_auth."user"(id) on delete cascade,
  provider_organization_id uuid not null references public.organizations(id) on delete restrict,
  provider_name text,
  appointment_at timestamptz not null,
  appointment_location text not null,
  proposed_price numeric(12,2) not null check (proposed_price >= 0),
  currency text not null default 'RWF' check (currency = 'RWF'),
  citizen_message text,
  status text not null default 'Offered'
    check (status in ('Offered','Accepted','Change requested','Declined','Confirmed','Cancelled')),
  created_by uuid references neon_auth."user"(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_offers_location_nonempty check (length(btrim(appointment_location)) > 0),
  constraint booking_offers_provider_nonempty check (provider_name is null or length(btrim(provider_name)) > 0)
);

create unique index if not exists booking_offers_one_open_per_request
  on public.booking_offers(request_id)
  where status in ('Offered','Accepted','Change requested');

alter table public.booking_offers add column if not exists provider_organization_id uuid references public.organizations(id) on delete restrict;
alter table public.booking_offers alter column provider_organization_id set not null;

create index if not exists booking_offers_citizen_created
  on public.booking_offers(citizen_id, created_at desc);

create table if not exists public.booking_offer_history (
  id uuid primary key default gen_random_uuid(),
  booking_offer_id uuid not null references public.booking_offers(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references neon_auth."user"(id) on delete set null,
  summary text,
  appointment_at timestamptz,
  appointment_location text,
  proposed_price numeric(12,2),
  created_at timestamptz not null default now()
);

create index if not exists booking_offer_history_offer_created
  on public.booking_offer_history(booking_offer_id, created_at);

alter table public.booking_offers enable row level security;
alter table public.booking_offer_history enable row level security;

drop policy if exists booking_offers_owner_or_admin_select on public.booking_offers;
create policy booking_offers_owner_or_admin_select
  on public.booking_offers for select to authenticated
  using (citizen_id = auth.uid() or public.is_active_admin());

drop policy if exists booking_offer_history_owner_or_admin_select on public.booking_offer_history;
create policy booking_offer_history_owner_or_admin_select
  on public.booking_offer_history for select to authenticated
  using (
    exists (
      select 1 from public.booking_offers b
      where b.id = booking_offer_history.booking_offer_id
        and (b.citizen_id = auth.uid() or public.is_active_admin())
    )
  );

revoke all on public.booking_offers from anonymous, public;
revoke all on public.booking_offer_history from anonymous, public;
grant select on public.booking_offers, public.booking_offer_history to authenticated;
revoke insert, update, delete on public.booking_offers, public.booking_offer_history from authenticated;

drop function if exists public.admin_send_booking_offer(uuid,timestamptz,text,numeric,text,text);

create or replace function public.admin_send_booking_offer(
  p_request_id uuid,
  p_provider_organization_id uuid,
  p_appointment_at timestamptz,
  p_appointment_location text,
  p_proposed_price numeric,
  p_citizen_message text default null
) returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_admin uuid := auth.uid();
  v_citizen uuid;
  v_offer_id uuid;
  v_old_status text;
  v_request_old_status text;
  v_provider_name text;
begin
  if v_admin is null or not public.is_active_admin() then
    raise exception 'An active administrator must be signed in.';
  end if;
  if p_request_id is null or p_appointment_at is null
     or p_appointment_at <= pg_catalog.now()
     or p_proposed_price is null or p_proposed_price < 0
     or p_appointment_location is null or pg_catalog.btrim(p_appointment_location) = '' then
    raise exception 'Provide a future appointment date and time, location, and a valid RWF price.';
  end if;
  if p_provider_organization_id is null then
    raise exception 'Select a verified support provider.';
  end if;
  select o.name into v_provider_name
  from public.organizations o
  where o.id = p_provider_organization_id and o.verified is true
  for share;
  if not found then
    raise exception 'The selected support provider is not verified or is unavailable.';
  end if;

  select r.citizen_id, r.status into v_citizen, v_request_old_status
  from public.requests r
  where r.id = p_request_id
    and r.status not in ('Closed','Cancelled','Completed','Served')
  for update;
  if not found then
    raise exception 'The citizen request was not found or is no longer open.';
  end if;

  select b.id, b.status into v_offer_id, v_old_status
  from public.booking_offers b
  where b.request_id = p_request_id
    and b.status in ('Offered','Accepted','Change requested')
  for update;

  if v_offer_id is not null and v_old_status not in ('Change requested') then
    raise exception 'This request already has an offer awaiting the citizen or administrator.';
  end if;

  if v_offer_id is null then
    insert into public.booking_offers (
      request_id, citizen_id, provider_organization_id, provider_name, appointment_at,
      appointment_location, proposed_price, currency, citizen_message, status, created_by
    ) values (
      p_request_id, v_citizen, p_provider_organization_id, v_provider_name,
      p_appointment_at, pg_catalog.btrim(p_appointment_location),
      p_proposed_price, 'RWF', nullif(pg_catalog.btrim(p_citizen_message), ''),
      'Offered', v_admin
    ) returning id into v_offer_id;
  else
    update public.booking_offers
    set provider_organization_id = p_provider_organization_id,
        provider_name = v_provider_name,
        appointment_at = p_appointment_at,
        appointment_location = pg_catalog.btrim(p_appointment_location),
        proposed_price = p_proposed_price,
        citizen_message = nullif(pg_catalog.btrim(p_citizen_message), ''),
        status = 'Offered',
        created_by = v_admin,
        updated_at = pg_catalog.now()
    where id = v_offer_id;
  end if;

  insert into public.booking_offer_history (
    booking_offer_id, old_status, new_status, changed_by, summary,
    appointment_at, appointment_location, proposed_price
  ) values (
    v_offer_id, v_old_status, 'Offered', v_admin, 'Administrator sent an appointment proposal to the citizen.',
    p_appointment_at, pg_catalog.btrim(p_appointment_location), p_proposed_price
  );

  update public.requests
  set status = 'Awaiting citizen response', updated_at = pg_catalog.now()
  where id = p_request_id;

  insert into public.request_status_history(request_id, old_status, new_status, changed_by, notes)
  values (p_request_id, v_request_old_status, 'Awaiting citizen response', v_admin,
          'Administrator sent an appointment proposal.');

  insert into public.account_notifications (
    recipient_user_id, request_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen, p_request_id, 'booking_offer_received',
    'Appointment proposal received',
    'Project Conqueror has sent you an appointment proposal. Sign in to review the date, location and price, then accept, decline or request a change.',
    'in_app', 'pending'
  );

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (v_admin, 'citizen_booking_offer_sent', 'booking_offer', v_offer_id,
    pg_catalog.jsonb_build_object('request_id', p_request_id, 'price_rwf', p_proposed_price));

  return v_offer_id;
end;
$function$;

create or replace function public.citizen_decide_booking_offer(
  p_offer_id uuid,
  p_decision text,
  p_message text default null
) returns text
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_user uuid := auth.uid();
  v_request uuid;
  v_old text;
  v_new text;
  v_request_old_status text;
begin
  if v_user is null or p_offer_id is null then
    raise exception 'Sign in and select an appointment proposal.';
  end if;
  if p_decision is null or p_decision not in ('Accepted','Declined','Change requested') then
    raise exception 'Choose accept, decline or request a change.';
  end if;

  select b.request_id, b.status into v_request, v_old
  from public.booking_offers b
  where b.id = p_offer_id and b.citizen_id = v_user
  for update;
  if not found or v_old <> 'Offered' then
    raise exception 'This appointment proposal is not available for your account.';
  end if;

  v_new := p_decision;
  update public.booking_offers
  set status = v_new, updated_at = pg_catalog.now()
  where id = p_offer_id;

  insert into public.booking_offer_history(
    booking_offer_id, old_status, new_status, changed_by, summary
  ) values (
    p_offer_id, v_old, v_new, v_user,
    case v_new
      when 'Accepted' then 'Citizen accepted the appointment proposal.'
      when 'Declined' then 'Citizen declined the appointment proposal.'
      else nullif(pg_catalog.btrim(p_message), ' ')
    end
  );

  select r.status into v_request_old_status
  from public.requests r where r.id = v_request for update;

  update public.requests
  set status = case v_new
      when 'Accepted' then 'Awaiting administrator confirmation'
      when 'Declined' then 'Booking declined by citizen'
      else 'Change requested by citizen'
    end,
    updated_at = pg_catalog.now()
  where id = v_request;

  insert into public.request_status_history(request_id, old_status, new_status, changed_by, notes)
  values (
    v_request, v_request_old_status,
    case v_new
      when 'Accepted' then 'Awaiting administrator confirmation'
      when 'Declined' then 'Booking declined by citizen'
      else 'Change requested by citizen'
    end,
    v_user, nullif(pg_catalog.btrim(p_message), '')
  );

  insert into public.account_notifications(
    recipient_user_id, request_id, notification_type, title, message, channel, delivery_status
  )
  select am.user_id, v_request, 'citizen_booking_decision',
    'Citizen responded to appointment proposal',
    case v_new
      when 'Accepted' then 'The citizen accepted the appointment proposal. Please confirm the booking.'
      when 'Declined' then 'The citizen declined the appointment proposal.'
      else 'The citizen requested a change to the appointment proposal.'
    end,
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (v_user, 'citizen_booking_decision', 'booking_offer', p_offer_id,
    pg_catalog.jsonb_build_object('decision', v_new, 'message', p_message));

  return v_new;
end;
$function$;

create or replace function public.admin_confirm_booking_offer(p_offer_id uuid)
returns text
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_admin uuid := auth.uid();
  v_request uuid;
  v_citizen uuid;
  v_old text;
begin
  if v_admin is null or not public.is_active_admin() then
    raise exception 'An active administrator must be signed in.';
  end if;

  select b.request_id, b.citizen_id, b.status
  into v_request, v_citizen, v_old
  from public.booking_offers b
  where b.id = p_offer_id
  for update;

  if not found or v_old <> 'Accepted' then
    raise exception 'The citizen must accept the appointment proposal before confirmation.';
  end if;

  update public.booking_offers
  set status = 'Confirmed', updated_at = pg_catalog.now()
  where id = p_offer_id;

  insert into public.booking_offer_history(
    booking_offer_id, old_status, new_status, changed_by, summary
  ) values (p_offer_id, v_old, 'Confirmed', v_admin, 'Administrator confirmed the citizen-approved appointment.');

  update public.requests
  set status = 'Appointment confirmed', updated_at = pg_catalog.now()
  where id = v_request;

  insert into public.request_status_history(request_id, old_status, new_status, changed_by, notes)
  values (v_request, 'Awaiting administrator confirmation', 'Appointment confirmed', v_admin, 'Administrator confirmed the citizen-approved appointment.');

  insert into public.account_notifications(
    recipient_user_id, request_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen, v_request, 'booking_confirmed',
    'Your appointment is confirmed',
    'Your appointment is confirmed. Sign in to view the final details and keep your reference number.',
    'in_app', 'pending'
  );

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (v_admin, 'citizen_booking_confirmed', 'booking_offer', p_offer_id,
    pg_catalog.jsonb_build_object('request_id', v_request));

  return 'Confirmed';
end;
$function$;

revoke all on function public.admin_send_booking_offer(uuid,uuid,timestamptz,text,numeric,text) from public, anonymous;
revoke all on function public.citizen_decide_booking_offer(uuid,text,text) from public, anonymous;
revoke all on function public.admin_confirm_booking_offer(uuid) from public, anonymous;
grant execute on function public.admin_send_booking_offer(uuid,uuid,timestamptz,text,numeric,text) to authenticated;
grant execute on function public.citizen_decide_booking_offer(uuid,text,text) to authenticated;
grant execute on function public.admin_confirm_booking_offer(uuid) to authenticated;

commit;
