# Schema-only SQL baseline — current status

## Result

A genuine, reproducible schema-only SQL baseline has **not** been generated yet. No production data, authentication users, secrets, API keys, or personal records were copied.

## Exact technical blocker

The connected Supabase interface can inspect PostgreSQL catalog metadata, list tables, inspect policies and functions, and generate TypeScript database types. It does not expose a `pg_dump` / schema-export operation.

The existing repository does not contain:
- `supabase/config.toml`;
- a Supabase CLI dependency or checked-in CLI binary;
- a Docker-based local Supabase configuration;
- a schema snapshot/export script.

The available execution container also has no `pg_dump`, Supabase CLI, Docker, or Bun executable, and it is not a checkout of the repository. The current package scripts depend on Bun and the repository's installed Node dependencies, which are not present in this runtime.

Therefore a complete baseline cannot honestly be called a `pg_dump --schema-only` equivalent using the current tools. A hand-built partial DDL file from catalog queries would risk omitting triggers, grants, extensions, custom types, function dependencies, or Supabase-managed objects, so it is deliberately not being labelled a reproducible baseline.

## Safe next route

Use an existing no-cost execution environment that already has Supabase CLI / PostgreSQL client tools and repository access, with the database connection configured read-only. Export only application schemas and schema objects; exclude all table data, `auth.users`, storage objects, secrets, and environment files. Review the dump for credentials and personal values before committing it. No new cloud branch, paid service, or production mutation is required for the export itself, but the connection must support schema inspection.

## Production safety

This document contains no production data or secrets. No SQL was executed against production to create a baseline. The feature-branch migrations remain unapplied.
