#!/usr/bin/env bash
# Local-only PostgreSQL validation. Never points at Supabase or a cloud database.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SQL_FILE="$ROOT/architecture/v50/model/enterprise-v50.sql"
PGHOST="${QQQ_LOCAL_PGHOST:-127.0.0.1}"
PGPORT="${QQQ_LOCAL_PGPORT:-5432}"
PGUSER="${QQQ_LOCAL_PGUSER:-$USER}"

case "$PGHOST" in
  localhost|127.0.0.1|::1) ;;
  *) echo "Refusing non-local PGHOST=$PGHOST" >&2; exit 2 ;;
esac

for bin in psql createdb dropdb; do
  command -v "$bin" >/dev/null 2>&1 || { echo "Missing required local tool: $bin" >&2; exit 2; }
done
test -s "$SQL_FILE" || { echo "V50 SQL file missing or empty" >&2; exit 2; }

DB="qqq_v50_validation_$$"
export PGHOST PGPORT PGUSER
cleanup() { dropdb --if-exists --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" "$DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM

createdb --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" "$DB"
psql --no-psqlrc --set ON_ERROR_STOP=1 --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" --file="$SQL_FILE"

table_count="$(psql -XAt --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='qqq_v50' AND table_type='BASE TABLE';")"
rls_count="$(psql -XAt --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" -c "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='qqq_v50' AND c.relkind='r' AND c.relrowsecurity;")"
force_count="$(psql -XAt --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" -c "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='qqq_v50' AND c.relkind='r' AND c.relforcerowsecurity;")"
policy_count="$(psql -XAt --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" -c "SELECT count(*) FROM pg_policies WHERE schemaname='qqq_v50';")"
index_count="$(psql -XAt --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" -c "SELECT count(*) FROM pg_indexes WHERE schemaname='qqq_v50';")"

printf 'tables=%s rls=%s force_rls=%s policies=%s indexes=%s\n' "$table_count" "$rls_count" "$force_count" "$policy_count" "$index_count"
test "$table_count" = 11
test "$rls_count" = 11
test "$force_count" = 11
test "$policy_count" = 0
test "$index_count" = 12

# Planning smoke checks only; no production workload or latency claim.
psql -X --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$DB" <<'SQL'
EXPLAIN (COSTS, VERBOSE)
SELECT node_id FROM qqq_v50.enterprise_node
WHERE tenant_id = '00000000-0000-0000-0000-000000000001'
  AND node_type = 'PROJECT'
  AND lifecycle_state = 'ACTIVE';
SQL

echo "PASS: local disposable database model smoke test"
echo "NOTE: this is schema/plan smoke evidence, not a tenant-security penetration test or production performance benchmark."
