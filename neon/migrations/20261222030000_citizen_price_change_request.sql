-- Allow citizens to request a change to a proposed appointment price.
-- An administrator can then submit a revised price against the same provider-proposed schedule.

ALTER TABLE public.appointment_tickets
  DROP CONSTRAINT IF EXISTS appointment_tickets_price_decision_check;
ALTER TABLE public.appointment_tickets
  ADD CONSTRAINT appointment_tickets_price_decision_check
  CHECK (price_decision = ANY (ARRAY['Pending'::text, 'Accepted'::text, 'Declined'::text, 'Change requested'::text]));

ALTER TABLE public.appointment_tickets
  DROP CONSTRAINT IF EXISTS appointment_tickets_status_check;
ALTER TABLE public.appointment_tickets
  ADD CONSTRAINT appointment_tickets_status_check
  CHECK (status = ANY (ARRAY[
    'Draft'::text,
    'Sent to organization'::text,
    'Received by organization'::text,
    'Awaiting doctor response'::text,
    'Awaiting citizen price approval'::text,
    'Price change requested'::text,
    'Awaiting appointment confirmation'::text,
    'Confirmed'::text,
    'Declined by organization'::text,
    'Declined by citizen'::text,
    'Reschedule requested'::text,
    'Completed'::text,
    'Cancelled'::text
  ]));

CREATE OR REPLACE FUNCTION public.decide_appointment_price(p_ticket_id uuid, p_decision text)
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
  v_new_status text;
  v_notification_type text;
  v_title text;
  v_message text;
  v_request_old_status text;
  v_request_new_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_decision is null or p_decision not in ('Accepted', 'Declined', 'Change requested') then
    raise exception 'Choose Accepted, Declined, or Change requested.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
    and t.price_decision = 'Pending'
    and t.agreed_price is not null
  for update of t;

  if not found or v_old_status <> 'Awaiting citizen price approval' then
    raise exception 'This price decision is not available to your account.';
  end if;

  -- Serialize the citizen's decision against concurrent consent withdrawal.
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

  if p_decision = 'Accepted' then
    v_new_status := 'Awaiting appointment confirmation';
    v_notification_type := 'citizen_accepted_price';
    v_title := 'Citizen accepted the proposed price';
    v_message := 'The citizen has accepted the proposed appointment price. Please continue with appointment confirmation.';
  elsif p_decision = 'Declined' then
    v_new_status := 'Declined by citizen';
    v_notification_type := 'citizen_declined_price';
    v_title := 'Citizen declined the proposed price';
    v_message := 'The citizen has declined the proposed appointment price. Please review the appointment.';
  else
    v_new_status := 'Price change requested';
    v_notification_type := 'citizen_price_change_requested';
    v_title := 'Citizen requested a price change';
    v_message := 'The citizen requested a change to the proposed appointment price. Review the request and submit a revised price if appropriate.';
  end if;

  update public.appointment_tickets
  set price_decision = p_decision,
      status = v_new_status,
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, v_new_status, v_user_id);

  v_request_new_status := case
    when p_decision = 'Accepted' then 'In progress'
    when p_decision = 'Declined' then 'Pending'
    else 'Under review'
  end;
  select r.status into v_request_old_status
  from public.requests r where r.id = v_request_id for update;

  if v_request_old_status is distinct from v_request_new_status then
    update public.requests
    set status = v_request_new_status, updated_at = pg_catalog.now()
    where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_old_status, v_request_new_status, v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    v_notification_type, v_title, v_message, 'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    v_notification_type,
    v_title,
    v_message,
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'citizen_price_decision', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('decision', p_decision, 'organization_id', v_organization_id));

  return v_new_status;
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
      and am.must_change_password is false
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
    and t.price_decision in ('Pending', 'Change requested')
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

  if not found or v_old_status not in ('Received by organization', 'Price change requested') then
    raise exception 'The verified provider must have proposed a future appointment date, time and location before the administrator can propose or revise a price.';
  end if;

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
    'A proposed price is available for your appointment. Please sign in to review, accept, decline, or request a change.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'appointment_price_proposed', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('price', p_price, 'currency', p_currency, 'organization_id', v_organization_id));

  return 'Awaiting citizen price approval';
end;
$function$;
