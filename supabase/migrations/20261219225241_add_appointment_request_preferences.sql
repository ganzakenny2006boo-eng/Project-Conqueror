-- Add citizen preferences to appointment/referral requests.
-- Reconstructed from the live production schema and application usage.
-- Existing production migration version: 20261219225241.
begin;

alter table public.requests
  add column if not exists preferred_appointment_date date,
  add column if not exists preferred_appointment_time text,
  add column if not exists preferred_consultation_mode text,
  add column if not exists preferred_location text,
  add column if not exists affordability_note text;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.requests'::regclass
      and conname = 'requests_preferred_consultation_mode_check'
  ) then
    alter table public.requests
      add constraint requests_preferred_consultation_mode_check
      check (
        preferred_consultation_mode is null
        or preferred_consultation_mode in ('in_person', 'online', 'either')
      );
  end if;
end;
$migration$;

commit;
