#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres database over a
# minimal stand-in for Supabase's auth schema, then runs the access-rule
# checks. Needs a local Postgres you can reach as the postgres superuser.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=bodorrio_test
# Reads SQL from stdin; first argument is the database.
run_sql() {
  if [ "$(id -u)" = 0 ]; then su postgres -c "psql -q -d $1 ${2:-}"; else psql -q -U postgres -d "$1" ${2:-}; fi
}
echo "drop database if exists $DB; create database $DB;" | run_sql postgres >/dev/null 2>&1
cat db-tests/shim.sql supabase/migrations/*.sql | run_sql "$DB" "-v ON_ERROR_STOP=1"
run_sql "$DB" < db-tests/rls_test.sql
