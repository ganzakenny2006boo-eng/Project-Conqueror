-- Persist each signed-in account's selected interface language.
-- Reconstructed from the live production schema and RLS policies.
-- Existing production migration version: 20261219145101.
begin;

create table if not exists public.account_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'rw', 'fr')),
  updated_at timestamptz not null default now()
);

alter table public.account_preferences enable row level security;
revoke all on table public.account_preferences from public, anon;
grant select, insert, update on table public.account_preferences to authenticated;

drop policy if exists "Users read their own account preferences" on public.account_preferences;
create policy "Users read their own account preferences"
on public.account_preferences
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users insert their own account preferences" on public.account_preferences;
create policy "Users insert their own account preferences"
on public.account_preferences
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Users update their own account preferences" on public.account_preferences;
create policy "Users update their own account preferences"
on public.account_preferences
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

commit;
