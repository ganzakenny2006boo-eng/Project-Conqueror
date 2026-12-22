-- Enforce the agreed appointment sequence:
-- 1. Provider accepts the referral and proposes date/time/location.
-- 2. Administrator proposes the RWF price.
-- 3. Citizen accepts or declines the price.
-- 4. Administrator confirms the provider's exact appointment proposal.

CREATE OR REPLACE FUNCTION public.schedule_appointment(
  p_ticket_id uuid,
  p_proposed_appointment_at timestamptz,
  p_location text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_proposed_at timestamptz;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_proposed_appointment_at is null
     or p_proposed_appointment_at <= pg_catalog.now()
     or p_location is null
     or pg_catalog.btrim(p_location) = ''
     or pg_catalog.length(pg_catalog.btrim(p_location)) > 500 then
    raise exception 'Choose a future appointment date, time and valid location.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.proposed_appointment_at
    into v_citizen_id, v_request_id, v_organization_id, v_old_proposed_at
  from public.appointment_tickets t
  join public.requests r
    on r.id = t.request_id and r.citizen_id = t.citizen_id
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.status = 'Received by organization'
    and t.price_decision = 'Pending'
    and t.organization_response = 'Approved'
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.user_id = v_user_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  for update of t;

  if not found then
    raise exception 'Only an active organisation administrator for the verified provider may propose an appointment after accepting the referral and before the administrator proposes a price.';
  end if;

  -- Serialize provider action against a concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;

  if not found then
    raise exception 'Active citizen consent is required to propose an appointment.';
  end if;

  update public.appointment_tickets
  set proposed_appointment_at = p_proposed_appointment_at,
      appointment_location = pg_catalog.btrim(p_location),
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'provider_schedule_proposed',
    'Support Provider proposed an appointment',
    'The Support Provider has proposed an appointment time and location. Sign in to review the details while the platform administrator completes the price proposal and confirmation.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'provider_schedule_proposed',
    'Support Provider proposed an appointment',
    'The Support Provider has submitted a proposed appointment schedule. Review it before proposing the appointment price.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_user_id,
    case when v_old_proposed_at is null then 'provider_appointment_schedule_proposed'
         else 'provider_appointment_schedule_updated' end,
    'appointment_ticket',
    p_ticket_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'proposed_appointment_at', p_proposed_appointment_at
    )
  );

  return 'Appointment schedule proposed';
end;
$function$;

CREATE OR REPLACE FUNCTION public.propose_appointment_price(
  p_ticket_id uuid,
  p_price numeric,
  p_currency text DEFAULT 'RWF'::text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.admin_role = 'super_admin'
      and am.active is true
  ) then
    raise exception 'Only an active super administrator can propose a price.';
  end if;

  if p_ticket_id is null or p_price is null or p_price < 0 then
    raise exception 'A valid non-negative price is required.';
  end if;

  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Use a valid three-letter currency code.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.organization_response = 'Approved'
    and t.price_decision = 'Pending'
    and t.proposed_appointment_at is not null
    and t.proposed_appointment_at > pg_catalog.now()
    and nullif(pg_catalog.btrim(t.appointment_location), '') is not null
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  for update of t;

  if not found or v_old_status <> 'Received by organization' then
    raise exception 'The verified provider must accept the referral and propose a future appointment date, time and location before the administrator can propose a price.';
  end if;

  -- Serialize price proposal against concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required.';
  end if;

  if not exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_citizen_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active citizen consent is required.';
  end if;

  update public.appointment_tickets
  set agreed_price = p_price,
      currency = p_currency,
      price_decision = 'Pending',
      status = 'Awaiting citizen price approval',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Awaiting citizen price approval', v_user_id);

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'appointment_price_proposed',
    'Appointment price available',
    'A proposed price is available for your appointment. Please sign in to review and accept or decline it.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'appointment_price_proposed', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('price', p_price, 'currency', p_currency, 'organization_id', v_organization_id));

  return 'Awaiting citizen price approval';
end;
$function$;

CREATE OR REPLACE FUNCTION public.confirm_appointment(p_ticket_id uuid, p_confirmed_at timestamp with time zone, p_location text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_proposed_at timestamptz;
  v_proposed_location text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.admin_role = 'super_admin'
      and am.active is true
      and am.must_change_password is false
  ) then
    raise exception 'Only an active super administrator can confirm appointments.';
  end if;

  if p_ticket_id is null then
    raise exception 'An appointment ticket is required.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status,
         t.proposed_appointment_at, t.appointment_location
    into v_citizen_id, v_request_id, v_organization_id, v_old_status,
         v_proposed_at, v_proposed_location
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
    and t.price_decision = 'Accepted'
    and t.organization_response = 'Approved'
  for update;

  if not found or v_old_status <> 'Awaiting appointment confirmation' then
    raise exception 'Provider approval and citizen price acceptance are required before confirmation.';
  end if;

  if v_proposed_at is null
     or v_proposed_at <= pg_catalog.now()
     or v_proposed_location is null
     or pg_catalog.btrim(v_proposed_location) = '' then
    raise exception 'The Support Provider must propose a future appointment date, time and location before confirmation.';
  end if;

  -- The administrator confirms the provider's proposal; they cannot replace its schedule.
  if p_confirmed_at is distinct from v_proposed_at
     or p_location is null
     or pg_catalog.btrim(p_location) is distinct from v_proposed_location then
    raise exception 'Confirm the exact date, time and location proposed by the Support Provider.';
  end if;

  -- Serialize confirmation against concurrent citizen consent withdrawal.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;

  if not found then
    raise exception 'Active citizen consent is required.';
  end if;

  update public.appointment_tickets
  set confirmed_appointment_at = v_proposed_at,
      status = 'Confirmed',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Confirmed', v_user_id);

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'Your appointment has been confirmed. Sign in to review the appointment details.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'The appointment has been confirmed by Project Conqueror.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'appointment_confirmed',
    'Appointment confirmed',
    'The appointment has been confirmed. Review the appointment record.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'appointment_confirmed', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'confirmed_appointment_at', v_proposed_at
    ));

  return 'Confirmed';
end;
$function$;
