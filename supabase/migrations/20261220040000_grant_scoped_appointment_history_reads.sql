-- Restore authenticated read access while retaining row-level restrictions.
-- Ticket policies already restrict citizens to their own tickets, provider
-- organisation admins to consented referrals, and active admins to oversight.
grant select on table public.appointment_tickets to authenticated;
grant select on table public.appointment_ticket_history to authenticated;
grant select on table public.request_status_history to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'request_status_history'
      and policyname = 'Active administrators read request history'
  ) then
    create policy "Active administrators read request history"
      on public.request_status_history
      for select
      to authenticated
      using ((select public.is_active_admin()));
  end if;
end
$$;
