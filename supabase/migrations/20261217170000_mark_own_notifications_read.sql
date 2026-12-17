-- Let each signed-in account mark only its own notification as read.
-- Prepared on the feature branch only; not applied to production.

create or replace function public.mark_own_notification_read(
  p_notification_id uuid,
  p_notification_kind text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or p_notification_id is null then
    return false;
  end if;

  if p_notification_kind = 'account' then
    update public.account_notifications
    set read_at = coalesce(read_at, now())
    where id = p_notification_id
      and recipient_user_id = v_user_id;
    return found;
  elsif p_notification_kind = 'citizen' then
    update public.notifications
    set read_at = coalesce(read_at, now())
    where id = p_notification_id
      and citizen_id = v_user_id;
    return found;
  end if;

  raise exception 'Unsupported notification type.';
end;
$function$;

revoke all on function public.mark_own_notification_read(uuid,text) from public, anon;
grant execute on function public.mark_own_notification_read(uuid,text) to authenticated;
