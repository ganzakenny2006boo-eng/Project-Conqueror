-- Allow an organisation's active administrator to manage its service directory.
-- Prepared on the feature branch only; not applied to production.

create or replace function public.save_provider_service(
  p_organization_id uuid,
  p_service_id uuid,
  p_name text,
  p_description text,
  p_category text,
  p_location text,
  p_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
  v_service_id uuid;
begin
  if v_user_id is null or p_organization_id is null then
    raise exception 'Sign in with an active Support Provider administrator account.';
  end if;

  if not exists (
    select 1
    from public.organization_members om
    where om.organization_id = p_organization_id
      and om.user_id = v_user_id
      and om.active is true
      and om.member_role = 'organization_admin'
  ) then
    raise exception 'Only an active organisation administrator can manage services.';
  end if;

  if p_name is null or char_length(btrim(p_name)) not between 2 and 160
    or char_length(coalesce(p_description, '')) > 2000
    or char_length(coalesce(p_category, '')) > 120
    or char_length(coalesce(p_location, '')) > 300 then
    raise exception 'Enter a service name and keep the optional details within the stated limits.';
  end if;

  if p_service_id is null then
    insert into public.services (
      organization_id, name, description, category, location, active
    ) values (
      p_organization_id, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''),
      nullif(btrim(coalesce(p_category, '')), ''),
      nullif(btrim(coalesce(p_location, '')), ''),
      coalesce(p_active, false)
    )
    returning id into v_service_id;
  else
    update public.services
    set name = btrim(p_name),
        description = nullif(btrim(coalesce(p_description, '')), ''),
        category = nullif(btrim(coalesce(p_category, '')), ''),
        location = nullif(btrim(coalesce(p_location, '')), ''),
        active = coalesce(p_active, false)
    where id = p_service_id
      and organization_id = p_organization_id
    returning id into v_service_id;

    if v_service_id is null then
      raise exception 'The service was not found in your organisation.';
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (v_user_id,
    case when p_service_id is null then 'provider_service_created' else 'provider_service_updated' end,
    'service', v_service_id,
    jsonb_build_object('organization_id', p_organization_id, 'active', coalesce(p_active, false)));

  return v_service_id;
end;
$function$;

revoke all on function public.save_provider_service(uuid,uuid,text,text,text,text,boolean) from public, anon;
grant execute on function public.save_provider_service(uuid,uuid,text,text,text,text,boolean) to authenticated;
