# QQQ V50 zero-cost validation toolkit

This toolkit adds repeatable checks without creating cloud resources or changing Supabase.

## 1. Repository contract tests

Run from the repository root:

```bash
npm test
```

The V50 static tests verify the model's table inventory, transaction wrapper, RLS/forced-RLS coverage, absence of grants/policies, proposal-only agent constraints, tenant_id presence, index shape, and absence of destructive DDL/DML.

## 2. Local PostgreSQL smoke test (optional)

Requirements: a locally installed PostgreSQL server and client tools (`psql`, `createdb`, `dropdb`). The script refuses any host except localhost/127.0.0.1/::1. It creates a uniquely named temporary local database, applies the V50 SQL, checks catalog counts, prints one EXPLAIN plan, then drops the temporary database on exit.

```bash
bash tools/validate-v50-local-postgres.sh
```

Optional local connection settings: `QQQ_LOCAL_PGHOST` (localhost only), `QQQ_LOCAL_PGPORT`, and `QQQ_LOCAL_PGUSER`.

## 3. What these checks do not prove

- No cross-tenant attack simulation or authenticated Supabase role test.
- No proof of trusted identity, separation-of-duties identity authenticity, or independent human review.
- EXPLAIN on an empty local schema is not a representative workload benchmark.
- No cloud staging migration, backup restore, point-in-time recovery, or production rollback.
- No production changes, cloud resources, paid services, credentials, or secrets are used.

All evidence must remain labelled by exact commit SHA. Missing evidence is UNKNOWN, not PASS. Production remains HOLD until all independent release gates are satisfied.
