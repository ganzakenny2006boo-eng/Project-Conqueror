-- Expose appointment preferences to the assigned provider only through the existing
-- consent-gated referral-details function. The function's authorization checks are preserved.

begin;

drop function if exists public.get_provider_referral_details(uuid);

create function public.get_provider_referral_details(p_ticket_id uuid)
returns table(
  citizen_full_name text,
  citizen_district text,
  request_reference text,
  request_description text,
  service_name text,
  request_created_at timestamptz,
  preferred_appointment_date date,
  preferred_appointment_time text,
  preferred_consultation_mode text,
  preferred_location text,
  affordability_note text
)
language plpgsql
stable
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or p_ticket_id is null then
    raise exception 'Sign in and a referral ticket are required.';
  end if;

  return query
  select
    c.full_name,
    c.district,
    r.reference_number,
    coalesce(r.description, ''),
    s.name,
    r.created_at,
    r.preferred_appointment_date,
    r.preferred_appointment_time,
    r.preferred_consultation_mode,
    r.preferred_location,
    r.affordability_note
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
grant execute on function public.get_provider_referral_details(uuid) to authenticated, service_role;

commit;
