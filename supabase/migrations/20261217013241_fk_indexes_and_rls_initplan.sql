-- Safe performance hardening for Project Conqueror.
-- Feature branch only. NOT applied to production.
-- Indexes are additive, preserve rows, and IF NOT EXISTS makes reapplication safe.
-- RLS edits use ALTER POLICY only; command, roles, permissive mode and predicates
-- remain identical apart from wrapping auth.uid() in a scalar SELECT so Postgres
-- can evaluate it once per statement rather than once per candidate row.

begin;

create index if not exists idx_account_notifications_request_id
  on public.account_notifications (request_id);
create index if not exists idx_appointment_ticket_history_changed_by
  on public.appointment_ticket_history (changed_by);
create index if not exists idx_appointment_tickets_created_by
  on public.appointment_tickets (created_by);
create index if not exists idx_audit_logs_actor_id
  on public.audit_logs (actor_id);
create index if not exists idx_consent_records_citizen_id
  on public.consent_records (citizen_id);
create index if not exists idx_consent_records_organization_id
  on public.consent_records (organization_id);
create index if not exists idx_consent_records_request_id
  on public.consent_records (request_id);
create index if not exists idx_notifications_citizen_id
  on public.notifications (citizen_id);
create index if not exists idx_notifications_request_id
  on public.notifications (request_id);
create index if not exists idx_request_status_history_changed_by
  on public.request_status_history (changed_by);
create index if not exists idx_request_status_history_request_id
  on public.request_status_history (request_id);
create index if not exists idx_requests_citizen_id
  on public.requests (citizen_id);
create index if not exists idx_requests_service_id
  on public.requests (service_id);
create index if not exists idx_services_organization_id
  on public.services (organization_id);

-- Citizens: same ownership predicate and same authenticated role.
alter policy "Citizens can create their own profile"
  on public.citizens
  with check ((select auth.uid()) = id);

alter policy "Citizens can update their own profile"
  on public.citizens
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

alter policy "Citizens can view their own profile"
  on public.citizens
  using ((select auth.uid()) = id);

-- Consent and notification reads remain restricted to the owning citizen.
alter policy "Citizens can view their own consent records"
  on public.consent_records
  using ((select auth.uid()) = citizen_id);

alter policy "Citizens can view their own notifications"
  on public.notifications
  using ((select auth.uid()) = citizen_id);

-- Request history remains visible only when its parent request belongs to caller.
alter policy "Citizens can view their own request history"
  on public.request_status_history
  using (
    exists (
      select 1
      from public.requests
      where requests.id = request_status_history.request_id
        and requests.citizen_id = (select auth.uid())
    )
  );

-- Request insert and select remain restricted to the owning citizen.
alter policy "Citizens can submit their own requests"
  on public.requests
  with check ((select auth.uid()) = citizen_id);

alter policy "Citizens can view their own requests"
  on public.requests
  using ((select auth.uid()) = citizen_id);

commit;
