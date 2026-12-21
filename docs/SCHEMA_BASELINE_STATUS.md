# Schema-only SQL baseline — current status

## Neon baseline

A reproducible application-schema baseline for the new Neon backend has now been generated and committed at:

`neon/migrations/0001_project_conqueror_baseline.sql`

It is generated from the live Neon PostgreSQL catalogs and includes the 19 application tables (15 public and 4 private), 187 constraints, 21 non-constraint indexes, row-level security settings, 21 policies, 37 database functions, table/column grants and function execution grants. It contains no row data, user accounts, secrets or credentials.

The migration assumes Neon Managed Auth has already created the `neon_auth` schema. Neon infrastructure resources (Managed Auth, Data API, private object-storage bucket and the `pcstorage` Function) are tracked separately in `neon.ts` and `neon/`.

## Historical Supabase baseline

The original Supabase project did not have a genuine `pg_dump --schema-only` export available through the connected interface. Its 11 applied migrations and source SQL remain in `supabase/migrations` as historical reference only. They must not be replayed against Neon because Supabase-specific objects such as `auth.users`, Supabase Storage and Edge Functions are not interchangeable with Neon Managed Auth and Neon Object Storage.

No Supabase production data or auth users have been migrated. The Neon application schema currently contains no citizen, provider, administrator or appointment records.
