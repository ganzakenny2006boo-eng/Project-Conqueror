# Schema-only SQL baseline — current status

## Result

A genuine, reproducible schema-only SQL baseline has **not** been generated yet. No production table data, authentication users, secrets, API keys, or personal records were exported.

## Current repository and database state

- The repository contains `supabase/config.toml` and the application migration files.
- Supabase currently records eleven applied migrations.
- The working branch contains eleven migration files. Ten migration filenames were aligned to the exact version numbers recorded in Supabase in commit `b663b040598ec2ebba94f114c24a40c58fcb282c`; the SQL blob contents were preserved unchanged. The initial migration already used the matching version.
- The existing project has fourteen public application tables, each with RLS enabled.
- The repository migration versions now correspond one-to-one with the recorded production migration versions. Do not run a migration push until a local `supabase migration list` confirms the alignment.

## Exact technical limitation

The connected Supabase interface can inspect PostgreSQL catalog metadata, list tables, inspect policies and functions, and generate TypeScript database types. It does not expose a complete `pg_dump --schema-only` operation.

The available execution container has no `pg_dump`, Supabase CLI, Docker, or Bun executable, and it is not a checkout of the repository. Therefore a complete baseline cannot honestly be called a `pg_dump --schema-only` equivalent using the current tools.

A hand-built partial DDL file from catalog queries could omit triggers, grants, extensions, custom types, function dependencies, or Supabase-managed objects, so it is deliberately not being labelled a reproducible baseline.

## Safe next route

Use an existing no-cost execution environment that already has Supabase CLI / PostgreSQL client tools and repository access, with the database connection configured read-only. Export only application schemas and schema objects; exclude all table data, `auth.users`, storage objects, secrets, and environment files. Review the dump for credentials and personal values before committing it.

## Production safety

The eleven migration records are already present in the existing Supabase project. No migration was applied, replayed, or modified during the filename reconciliation. No production data or secrets were exported.
