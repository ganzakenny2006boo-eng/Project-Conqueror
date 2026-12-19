-- Referral workflow completion. This migration is committed to the feature branch only.
-- It has NOT been applied to the production Supabase project.
-- All writes are authenticated, role/ownership checked, and limited to the
-- specific request, verified provider, consented ticket and assigned tenant.

create or replace function public.create_appointment_ticket(
  p_request_id uuid,
  p_organization_id uuid
)
returns table(ticket_id uuid, ticket_code text)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_service_id uuid;
  v_request_status text;
  v_ticket_id uuid;
  v_ticket_code text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.active is true
      and am.admin_role in ('super_admin', 'coordinator', 'support_officer')
  ) then
    raise exception 'An active referral coordinator is required.';
  end if;

  if p_request_id is null or p_organization_id is null then
    raise exception 'A request and Support Provider are required.';
  end if;

  select r.citizen_id, r.service_id, r.status
    into v_citizen_id, v_service_id, v_request_status
  from public.requests r
  where r.id = p_request_id
  for update;

  if not found then
    raise exception 'Support request not found.';
  end if;

  if v_request_status in ('Served', 'Unavailable', 'Closed') then
    raise exception 'This support request is no longer open for referral.';
  end if;

  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.verified is true
  ) then
    raise exception 'Only a verified Support Provider can receive a referral.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = p_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'The selected Support Provider has no active authorised administrator.';
  end if;

  if v_service_id is not null and not exists (
    select 1 from public.services s
    where s.id = v_service_id
      and s.organization_id = p_organization_id
      and s.active is true
  ) then
    raise exception 'The selected Support Provider does not offer the requested service.';
  end if;

  if exists (
    select 1 from public.appointment_tickets t
    where t.request_id = p_request_id
      and t.status not in ('Declined by organization', 'Declined by citizen', 'Cancelled', 'Completed')
  ) then
    raise exception 'This request already has an active referral ticket.';
  end if;

  insert into public.appointment_tickets (
    citizen_id, request_id, organization_id, created_by, status
  )
  values (
    v_citizen_id, p_request_id, p_organization_id, v_user_id, 'Draft'
  )
  returning id, appointment_tickets.ticket_code
    into v_ticket_id, v_ticket_code;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (v_ticket_id, null, 'Draft', v_user_id);

  if v_request_status <> 'Under review' then
    update public.requests
    set status = 'Under review', updated_at = pg_catalog.now()
    where id = p_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (p_request_id, v_request_status, 'Under review', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, v_ticket_id, p_request_id,
    'referral_consent_requested',
    'Review a proposed Support Provider referral',
    'Project Conqueror has selected a verified Support Provider for your request. Please review the provider and decide whether you consent to sharing your request details.',
    'in_app', 'pending'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_ticket_created', 'appointment_ticket', v_ticket_id,
    pg_catalog.jsonb_build_object('request_id', p_request_id, 'organization_id', p_organization_id));

  return query select v_ticket_id, v_ticket_code;
end;
$function$;

revoke all on function public.create_appointment_ticket(uuid, uuid) from public, anon;
grant execute on function public.create_appointment_ticket(uuid, uuid) to authenticated;


create or replace function public.grant_referral_consent(
  p_ticket_id uuid,
  p_language text default 'en'
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_organization_id uuid;
  v_organization_name text;
  v_consent_text text;
  v_notification_count integer := 0;
  v_request_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  if p_language is null or p_language not in ('en', 'rw', 'fr') then
    raise exception 'Choose a supported language.';
  end if;

  select t.request_id, t.organization_id, o.name
    into v_request_id, v_organization_id, v_organization_name
  from public.appointment_tickets t
  join public.organizations o on o.id = t.organization_id and o.verified is true
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
    and t.status = 'Draft'
  for update of t;

  if not found then
    raise exception 'This referral is not awaiting your consent.';
  end if;

  if exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_user_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active consent is already recorded for this referral.';
  end if;

  v_consent_text := case p_language
    when 'rw' then
      'Nemeye ko ibisobanuro by''ubusabe bwanjye bwo gufashwa bisangizwa ' ||
      v_organization_name ||
      ' kugira ngo busuzumwe kandi busubizwe ku bijyanye n''ubu busabe. Nzi ko nshobora gukuraho ubu burenganzira.'
    when 'fr' then
      'J''autorise le partage des informations de ma demande avec ' ||
      v_organization_name ||
      ' afin que ce prestataire puisse examiner ma demande et y répondre. Je comprends que je peux retirer mon consentement.'
    else
      'I consent to sharing the information in my support request with ' ||
      v_organization_name ||
      ' so this provider can review and respond to my referral. I understand that I can withdraw my consent.'
  end;

  insert into public.consent_records (
    citizen_id, request_id, organization_id, consent_given,
    consent_text, consented_at, withdrawn_at
  ) values (
    v_user_id, v_request_id, v_organization_id, true,
    v_consent_text, pg_catalog.now(), null
  );

  -- Consent is the explicit gate: only now is the ticket sent to the provider.
  update public.appointment_tickets
  set status = 'Sent to organization', updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, 'Draft', 'Sent to organization', v_user_id);

  v_notification_count := private.create_appointment_sent_notifications(p_ticket_id);
  if v_notification_count = 0 then
    raise exception 'No authorised provider notification could be created.';
  end if;

  select r.status into v_request_status
  from public.requests r
  where r.id = v_request_id
  for update;

  if v_request_status is distinct from 'Awaiting organization response' then
    update public.requests
    set status = 'Awaiting organization response', updated_at = pg_catalog.now()
    where id = v_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (v_request_id, v_request_status, 'Awaiting organization response', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, p_ticket_id, v_request_id,
    'referral_sent_to_provider',
    'Your referral has been sent',
    'Your consented support request has been sent to the selected Support Provider.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_consent_granted',
    'Citizen consent recorded',
    'The citizen has consented and the referral has been sent to the selected Support Provider.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_granted_and_sent', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id, 'organization_id', v_organization_id, 'language', p_language));

  return 'Referral sent to Support Provider';
end;
$function$;

revoke all on function public.grant_referral_consent(uuid, text) from public, anon;
grant execute on function public.grant_referral_consent(uuid, text) to authenticated;


create or replace function public.decline_referral_consent(p_ticket_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_old_status text;
  v_request_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  select t.request_id, t.status
    into v_request_id, v_old_status
  from public.appointment_tickets t
  where t.id = p_ticket_id
    and t.citizen_id = v_user_id
  for update;

  if not found or v_old_status <> 'Draft' then
    raise exception 'This referral is not awaiting your decision.';
  end if;

  update public.appointment_tickets
  set status = 'Declined by citizen',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Declined by citizen', v_user_id);

  select r.status into v_request_status from public.requests r where r.id = v_request_id for update;
  if v_request_status is distinct from 'Pending' then
    update public.requests set status = 'Pending', updated_at = pg_catalog.now() where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_status, 'Pending', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_consent_declined',
    'Citizen did not consent to this referral',
    'The citizen did not consent to sharing this request with the selected Support Provider. Do not send the referral.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_declined', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id));

  return 'Referral declined';
end;
$function$;

revoke all on function public.decline_referral_consent(uuid) from public, anon;
grant execute on function public.decline_referral_consent(uuid) to authenticated;


-- Withdraw consent through one audited, serialised operation.  Lock tickets
-- before consent rows, matching the lock order used by referral actions.
create or replace function public.withdraw_referral_consent(p_consent_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_organization_id uuid;
  v_ticket record;
  v_ticket_count integer := 0;
  v_request_old_status text;
begin
  if v_user_id is null or p_consent_id is null then
    raise exception 'Sign in and a consent record are required.';
  end if;

  select c.request_id, c.organization_id
    into v_request_id, v_organization_id
  from public.consent_records c
  where c.id = p_consent_id
    and c.citizen_id = v_user_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null;

  if not found then
    raise exception 'This active consent does not belong to your account.';
  end if;

  -- Match the ticket -> consent lock order used by response, price and
  -- confirmation RPCs to avoid a withdrawal/action deadlock.
  for v_ticket in
    select t.id, t.status
    from public.appointment_tickets t
    where t.citizen_id = v_user_id
      and t.request_id = v_request_id
      and t.organization_id = v_organization_id
      and t.status not in (
        'Declined by organization', 'Declined by citizen', 'Cancelled', 'Completed'
      )
    order by t.id
    for update
  loop
    update public.appointment_tickets
    set status = 'Cancelled', updated_at = pg_catalog.now()
    where id = v_ticket.id;

    insert into public.appointment_ticket_history (
      appointment_ticket_id, old_status, new_status, changed_by
    ) values (v_ticket.id, v_ticket.status, 'Cancelled', v_user_id);

    -- The ordinary provider-notification policy is consent-gated.  This
    -- narrowly scoped withdrawal notice is separately readable by the
    -- assigned active provider admin so the revocation is actually visible.
    insert into public.account_notifications (
      recipient_user_id, appointment_ticket_id, request_id,
      notification_type, title, message, channel, delivery_status
    )
    select om.user_id, v_ticket.id, v_request_id,
      'referral_consent_withdrawn',
      'Referral consent withdrawn',
      'The citizen has withdrawn consent. Stop further processing and do not access this referral through Project Conqueror.',
      'in_app', 'pending'
    from public.organization_members om
    where om.organization_id = v_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true;

    v_ticket_count := v_ticket_count + 1;
  end loop;

  -- Revoke every active record for this citizen/request/provider tuple.
  -- The provider access helper uses EXISTS, so leaving a duplicate active
  -- record would otherwise keep the referral visible after one row is withdrawn.
  update public.consent_records
  set consent_given = false,
      withdrawn_at = pg_catalog.now()
  where citizen_id = v_user_id
    and request_id = v_request_id
    and organization_id = v_organization_id
    and consent_given is true
    and withdrawn_at is null;

  if not found then
    raise exception 'Consent has already been withdrawn.';
  end if;

  if v_ticket_count > 0 then
    select r.status into v_request_old_status
    from public.requests r
    where r.id = v_request_id
    for update;

    if v_request_old_status is not null
       and v_request_old_status not in ('Pending', 'Served', 'Unavailable', 'Closed') then
      update public.requests
      set status = 'Pending', updated_at = pg_catalog.now()
      where id = v_request_id;

      insert into public.request_status_history (
        request_id, old_status, new_status, changed_by
      ) values (v_request_id, v_request_old_status, 'Pending', v_user_id);
    end if;
  end if;

  insert into public.account_notifications (
    recipient_user_id, notification_type, title, message, channel, delivery_status
  ) values (
    v_user_id, 'referral_consent_withdrawn',
    'Referral consent withdrawn',
    'Your consent has been withdrawn. The referral has been cancelled in Project Conqueror and the Support Provider can no longer access it through the platform.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, request_id, notification_type, title, message, channel, delivery_status
  )
  select am.user_id, v_request_id,
    'referral_consent_withdrawn',
    'Referral consent withdrawn',
    'The citizen has withdrawn consent. The referral was cancelled and provider access is blocked.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_consent_withdrawn', 'consent_record', p_consent_id,
    pg_catalog.jsonb_build_object(
      'request_id', v_request_id,
      'organization_id', v_organization_id,
      'cancelled_ticket_count', v_ticket_count
    ));

  return 'Referral consent withdrawn';
end;
$function$;

revoke all on function public.withdraw_referral_consent(uuid) from public, anon;
grant execute on function public.withdraw_referral_consent(uuid) to authenticated;

-- Prevent direct client updates from bypassing the audited withdrawal RPC.
revoke update (consent_given, withdrawn_at)
  on table public.consent_records from public, anon, authenticated;

-- Allow the assigned provider admin to see only the generic withdrawal notice
-- after consent has been revoked; ordinary referral reads remain consent-gated.
create or replace function private.organization_can_read_withdrawal_notification(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select auth.uid() is not null and exists (
    select 1
    from public.appointment_tickets t
    join public.organization_members om
      on om.organization_id = t.organization_id
     and om.user_id = (select auth.uid())
     and om.member_role = 'organization_admin'
     and om.active is true
    where t.id = p_ticket_id
      and t.status = 'Cancelled'
  );
$function$;

revoke all on function private.organization_can_read_withdrawal_notification(uuid) from public, anon;
grant execute on function private.organization_can_read_withdrawal_notification(uuid) to authenticated;

create policy "organization_admins_read_referral_consent_withdrawal_notifications"
on public.account_notifications
for select
to authenticated
using (
  recipient_user_id = (select auth.uid())
  and notification_type = 'referral_consent_withdrawn'
  and appointment_ticket_id is not null
  and private.organization_can_read_withdrawal_notification(appointment_ticket_id)
);


-- The old administrator-send endpoint is superseded by grant_referral_consent,
-- which sends only after the citizen explicitly approves the provider-specific
-- consent statement. Keep the legacy function for rollback compatibility but
-- remove its callable API privilege.
revoke all on function public.send_appointment_to_organization(uuid)
  from public, anon, authenticated;


create or replace function public.get_provider_referral_details(p_ticket_id uuid)
returns table (
  citizen_full_name text,
  citizen_district text,
  request_reference text,
  request_description text,
  service_name text,
  request_created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  -- Keep the authorization checks in the same SQL statement as the data
  -- read. This prevents a consent withdrawal between a separate check and
  -- the subsequent SELECT from exposing a referral after consent is revoked.
  return query
  select c.full_name, c.district, r.reference_number, coalesce(r.description, ''),
         s.name, r.created_at
  from public.appointment_tickets t
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  join public.citizens c on c.id = t.citizen_id
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  left join public.services s on s.id = r.service_id
  where t.id = p_ticket_id
    and t.status in (
      'Sent to organization', 'Received by organization',
      'Awaiting doctor response', 'Awaiting citizen price approval',
      'Awaiting appointment confirmation', 'Confirmed'
    )
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.user_id = v_user_id
        and om.active is true
        and om.member_role = 'organization_admin'
    )
    and exists (
      select 1 from public.consent_records cr
      where cr.citizen_id = t.citizen_id
        and cr.request_id = t.request_id
        and cr.organization_id = t.organization_id
        and cr.consent_given is true
        and cr.consented_at is not null
        and cr.withdrawn_at is null
    );

  if not found then
    raise exception 'You are not authorised to view this referral summary.';
  end if;
end;
$function$;

revoke all on function public.get_provider_referral_details(uuid) from public, anon;
grant execute on function public.get_provider_referral_details(uuid) to authenticated;


create or replace function public.send_appointment_to_organization(p_ticket_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_ticket_code text;
  v_old_status text;
  v_request_id uuid;
  v_citizen_id uuid;
  v_organization_id uuid;
  v_notification_count integer := 0;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.admin_role in ('super_admin', 'coordinator', 'support_officer')
      and am.active is true
  ) then
    raise exception 'An active referral coordinator is required.';
  end if;

  select t.ticket_code, t.status, t.request_id, t.citizen_id, t.organization_id
    into v_ticket_code, v_old_status, v_request_id, v_citizen_id, v_organization_id
  from public.appointment_tickets t
  join public.requests r on r.id = t.request_id and r.citizen_id = t.citizen_id
  join public.organizations o on o.id = t.organization_id and o.verified is true
  where t.id = p_ticket_id
  for update of t;

  if not found or v_old_status <> 'Draft' then
    raise exception 'Only a valid draft referral can be sent.';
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
    raise exception 'Recorded active citizen consent is required.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = v_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'No active Support Provider administrator is available.';
  end if;

  update public.appointment_tickets
  set status = 'Sent to organization', updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Sent to organization', v_user_id);

  v_notification_count := private.create_appointment_sent_notifications(p_ticket_id);
  if v_notification_count = 0 then
    raise exception 'No provider notification could be created.';
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'referral_sent_to_provider',
    'Your referral has been sent',
    'Your consented support request has been sent to the selected Support Provider.',
    'in_app', 'pending'
  );

  update public.requests
  set status = 'Awaiting organization response', updated_at = pg_catalog.now()
  where id = v_request_id;

  return v_ticket_code;
end;
$function$;

revoke all on function public.send_appointment_to_organization(uuid) from public, anon;
grant execute on function public.send_appointment_to_organization(uuid) to authenticated;


-- A provider reschedule request must have an explicit, consent-gated admin
-- path back to the provider.  The coordinator must arrange the revised terms
-- before reopening the provider's response step.
create or replace function public.reopen_rescheduled_referral(p_ticket_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_request_old_status text;
begin
  if v_user_id is null or not exists (
    select 1 from public.admin_members am
    where am.user_id = v_user_id
      and am.active is true
      and am.admin_role in ('super_admin', 'coordinator', 'support_officer')
  ) then
    raise exception 'An active referral coordinator is required.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
  from public.appointment_tickets t
  join public.organizations o
    on o.id = t.organization_id and o.verified is true
  join public.requests r
    on r.id = t.request_id and r.citizen_id = t.citizen_id
  where t.id = p_ticket_id
    and t.status = 'Reschedule requested'
    and t.organization_response = 'Reschedule requested'
  for update of t;

  if not found then
    raise exception 'This referral is not awaiting reschedule coordination.';
  end if;

  -- Keep the same ticket -> consent lock order as other workflow actions.
  perform 1 from public.consent_records c
  where c.citizen_id = v_citizen_id
    and c.request_id = v_request_id
    and c.organization_id = v_organization_id
    and c.consent_given is true
    and c.consented_at is not null
    and c.withdrawn_at is null
  for update;
  if not found then
    raise exception 'Active citizen consent is required to reopen this referral.';
  end if;

  if not exists (
    select 1 from public.organization_members om
    where om.organization_id = v_organization_id
      and om.member_role = 'organization_admin'
      and om.active is true
  ) then
    raise exception 'The verified Support Provider has no active administrator.';
  end if;

  update public.appointment_tickets
  set status = 'Sent to organization',
      organization_response = 'Pending',
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, 'Sent to organization', v_user_id);

  select r.status into v_request_old_status
  from public.requests r
  where r.id = v_request_id
  for update;

  if v_request_old_status is distinct from 'Awaiting organization response' then
    update public.requests
    set status = 'Awaiting organization response', updated_at = pg_catalog.now()
    where id = v_request_id;

    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by
    ) values (v_request_id, v_request_old_status, 'Awaiting organization response', v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select om.user_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned for provider review',
    'The referral has been returned for a fresh response after reschedule coordination. Please review the updated arrangements.',
    'in_app', 'pending'
  from public.organization_members om
  where om.organization_id = v_organization_id
    and om.member_role = 'organization_admin'
    and om.active is true;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned for provider review',
    'The Support Provider requested a change. Project Conqueror has coordinated the next step and returned the referral for a fresh provider response.',
    'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'referral_resubmitted_after_reschedule',
    'Referral returned to provider',
    'The referral was reopened after reschedule coordination and returned to the provider.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'referral_reopened_after_reschedule', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('request_id', v_request_id, 'organization_id', v_organization_id));

  return 'Referral returned to Support Provider';
end;
$function$;

revoke all on function public.reopen_rescheduled_referral(uuid) from public, anon;
grant execute on function public.reopen_rescheduled_referral(uuid) to authenticated;


create or replace function public.respond_to_appointment(
  p_ticket_id uuid,
  p_response text,
  p_notes text default null
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_citizen_id uuid;
  v_request_id uuid;
  v_organization_id uuid;
  v_old_status text;
  v_old_response text;
  v_new_status text;
  v_title text;
  v_message text;
  v_notification_type text;
  v_request_old_status text;
  v_request_new_status text;
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and an appointment ticket are required.';
  end if;

  if p_response is null or p_response not in ('Approved', 'Rejected', 'Reschedule requested') then
    raise exception 'Invalid Support Provider response.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status, t.organization_response
    into v_citizen_id, v_request_id, v_organization_id, v_old_status, v_old_response
  from public.appointment_tickets t
  where t.id = p_ticket_id
  for update;

  if not found or not private.organization_can_access_ticket(p_ticket_id) then
    raise exception 'You are not authorised to respond to this referral.';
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
    raise exception 'Active citizen consent is required to respond.';
  end if;

  if v_old_status not in ('Sent to organization', 'Received by organization')
     or v_old_response is distinct from 'Pending' then
    raise exception 'This referral cannot receive another response.';
  end if;

  if p_response = 'Approved' then
    v_new_status := 'Received by organization';
    v_notification_type := 'provider_response_approved';
    v_title := 'Support Provider accepted the referral';
    v_message := 'The selected Support Provider has accepted your referral.';
  elsif p_response = 'Rejected' then
    v_new_status := 'Declined by organization';
    v_notification_type := 'provider_response_rejected';
    v_title := 'Support Provider declined the referral';
    v_message := 'The selected Support Provider cannot accept this referral.';
  else
    v_new_status := 'Reschedule requested';
    v_notification_type := 'provider_reschedule_requested';
    v_title := 'Support Provider requested a change';
    v_message := 'The selected Support Provider has requested a change to the proposed arrangements.';
  end if;

  update public.appointment_tickets
  set organization_response = p_response,
      organization_response_notes = nullif(pg_catalog.btrim(p_notes), ''),
      status = v_new_status,
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, v_new_status, v_user_id);

  v_request_new_status := case p_response
    when 'Approved' then 'In progress'
    when 'Rejected' then 'Pending'
    else 'Under review'
  end;
  select r.status into v_request_old_status from public.requests r where r.id = v_request_id for update;
  if v_request_old_status is distinct from v_request_new_status then
    update public.requests set status = v_request_new_status, updated_at = pg_catalog.now() where id = v_request_id;
    insert into public.request_status_history (request_id, old_status, new_status, changed_by)
    values (v_request_id, v_request_old_status, v_request_new_status, v_user_id);
  end if;

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  ) values (
    v_citizen_id, p_ticket_id, v_request_id,
    v_notification_type, v_title, v_message, 'in_app', 'pending'
  );

  insert into public.account_notifications (
    recipient_user_id, appointment_ticket_id, request_id,
    notification_type, title, message, channel, delivery_status
  )
  select am.user_id, p_ticket_id, v_request_id,
    'provider_response_received',
    'Support Provider response received',
    'A Support Provider has responded to the referral. Review the response and next steps.',
    'in_app', 'pending'
  from public.admin_members am
  where am.active is true
    and am.admin_role in ('super_admin', 'coordinator', 'support_officer');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id, 'provider_referral_response', 'appointment_ticket', p_ticket_id,
    pg_catalog.jsonb_build_object('response', p_response, 'organization_id', v_organization_id));

  return v_new_status;
end;
$function$;

revoke all on function public.respond_to_appointment(uuid, text, text) from public, anon;
grant execute on function public.respond_to_appointment(uuid, text, text) to authenticated;


create or replace function public.decide_appointment_price(
  p_ticket_id uuid,
  p_decision text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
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

  if p_decision is null or p_decision not in ('Accepted', 'Declined') then
    raise exception 'Choose Accepted or Declined.';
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

  -- Serialize the citizen's price decision against concurrent consent withdrawal.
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
  else
    v_new_status := 'Declined by citizen';
    v_notification_type := 'citizen_declined_price';
    v_title := 'Citizen declined the proposed price';
    v_message := 'The citizen has declined the proposed appointment price. Please review the appointment.';
  end if;

  update public.appointment_tickets
  set price_decision = p_decision, status = v_new_status,
      updated_at = pg_catalog.now()
  where id = p_ticket_id;

  insert into public.appointment_ticket_history (
    appointment_ticket_id, old_status, new_status, changed_by
  ) values (p_ticket_id, v_old_status, v_new_status, v_user_id);

  v_request_new_status := case p_decision when 'Accepted' then 'In progress' else 'Pending' end;
  select r.status into v_request_old_status from public.requests r where r.id = v_request_id for update;
  if v_request_old_status is distinct from v_request_new_status then
    update public.requests set status = v_request_new_status, updated_at = pg_catalog.now() where id = v_request_id;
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
    'citizen_price_decision',
    'Citizen price decision received',
    'The citizen has recorded a decision on the proposed appointment price.',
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

revoke all on function public.decide_appointment_price(uuid, text) from public, anon;
grant execute on function public.decide_appointment_price(uuid, text) to authenticated;


create or replace function public.propose_appointment_price(
  p_ticket_id uuid,
  p_price numeric,
  p_currency text default 'RWF'
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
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
    and exists (
      select 1 from public.organization_members om
      where om.organization_id = t.organization_id
        and om.member_role = 'organization_admin'
        and om.active is true
    )
  for update of t;

  if not found or v_old_status <> 'Received by organization' then
    raise exception 'The verified provider must approve the referral before a price is proposed.';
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

revoke all on function public.propose_appointment_price(uuid, numeric, text) from public, anon;
grant execute on function public.propose_appointment_price(uuid, numeric, text) to authenticated;


create or replace function public.confirm_appointment(
  p_ticket_id uuid,
  p_confirmed_at timestamptz,
  p_location text default null
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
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
    raise exception 'Only an active super administrator can confirm appointments.';
  end if;

  if p_ticket_id is null or p_confirmed_at is null or p_confirmed_at <= pg_catalog.now()
     or p_location is null or pg_catalog.btrim(p_location) = '' then
    raise exception 'Choose a future appointment date, time and location.';
  end if;

  select t.citizen_id, t.request_id, t.organization_id, t.status
    into v_citizen_id, v_request_id, v_organization_id, v_old_status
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

  if not exists (
    select 1 from public.consent_records c
    where c.citizen_id = v_citizen_id
      and c.request_id = v_request_id
      and c.organization_id = v_organization_id
      and c.consent_given is true
      and c.consented_at is not null
      and c.withdrawn_at is null
  ) then
    raise exception 'Active citizen consent is required for confirmation.';
  end if;

  update public.appointment_tickets
  set confirmed_appointment_at = p_confirmed_at,
      appointment_location = nullif(pg_catalog.btrim(p_location), ''),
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
    pg_catalog.jsonb_build_object('request_id', v_request_id, 'organization_id', v_organization_id));

  return 'Confirmed';
end;
$function$;

revoke all on function public.confirm_appointment(uuid, timestamptz, text) from public, anon;
grant execute on function public.confirm_appointment(uuid, timestamptz, text) to authenticated;
