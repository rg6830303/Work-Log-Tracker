#!/usr/bin/env bash
#
# Applies the database setup to a Postgres/Supabase database and then
# verifies the result.
#
# Reads the connection string from DATABASE_URL and never prints it. Every
# step is idempotent, so re-running is safe and is in fact how you reset the
# login password.
#
# Used by .github/workflows/database.yml, and runnable by hand:
#
#   DATABASE_URL='postgresql://...' ./supabase/apply.sh
#
# Optional switches (default shown):
#   APPLY_SCHEMA=true      create tables, indexes, triggers, RLS policies
#   PROVISION_USER=true    create/reset the sign-in account
#   SEED_DEMO_DATA=false   insert a handful of sample jobs

set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is not set. Add it as a repository secret.}"

APPLY_SCHEMA="${APPLY_SCHEMA:-true}"
PROVISION_USER="${PROVISION_USER:-true}"
SEED_DEMO_DATA="${SEED_DEMO_DATA:-false}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# -v ON_ERROR_STOP=1 makes psql exit non-zero on the first failed statement,
# so a broken step fails the job instead of scrolling past.
run_sql_file() {
  psql "$DATABASE_URL" \
    --quiet \
    --no-psqlrc \
    -v ON_ERROR_STOP=1 \
    -f "$1"
}

query() {
  psql "$DATABASE_URL" --quiet --no-psqlrc --tuples-only --no-align -c "$1"
}

step() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
ok()   { printf '    \033[32m✓\033[0m %s\n' "$1"; }
bad()  { printf '    \033[31m✗\033[0m %s\n' "$1"; }

step "Checking the connection"
server_version="$(query "show server_version;" | tr -d '[:space:]')"
ok "connected to Postgres ${server_version}"

if [ "$APPLY_SCHEMA" = "true" ]; then
  step "Applying supabase/schema.sql"
  run_sql_file "$HERE/schema.sql"
  ok "schema applied"
else
  step "Skipping schema (APPLY_SCHEMA=$APPLY_SCHEMA)"
fi

if [ "$PROVISION_USER" = "true" ]; then
  step "Applying supabase/provision-user.sql"
  run_sql_file "$HERE/provision-user.sql"
  ok "login account created or password reset"
else
  step "Skipping user provisioning (PROVISION_USER=$PROVISION_USER)"
fi

if [ "$SEED_DEMO_DATA" = "true" ]; then
  step "Applying supabase/seed.sql"
  run_sql_file "$HERE/seed.sql"
  ok "sample data inserted"
fi

# ---------------------------------------------------------------------
# Verification. Everything below is read-only, and any failure here fails
# the job — a green run means the database really is ready.
# ---------------------------------------------------------------------
step "Verifying"
failures=0

check() {
  local label="$1" actual="$2" expected="$3"
  if [ "$actual" = "$expected" ]; then
    ok "$label"
  else
    bad "$label (expected $expected, got $actual)"
    failures=$((failures + 1))
  fi
}

check "all five tables exist" \
  "$(query "select count(*) from information_schema.tables
            where table_schema='public'
              and table_name in ('customers','jobs','expenses','media','user_settings');")" "5"

check "row-level security is enabled on every one of them" \
  "$(query "select count(*) from pg_tables
            where schemaname='public'
              and tablename in ('customers','jobs','expenses','media','user_settings')
              and rowsecurity;")" "5"

check "access policies are in place" \
  "$(query "select count(*) from pg_policies
            where schemaname='public'
              and tablename in ('customers','jobs','expenses','media','user_settings');")" "5"

check "paid-date and updated-at triggers are installed" \
  "$(query "select count(*) from pg_trigger t
            join pg_class c on c.oid = t.tgrelid
            join pg_namespace n on n.oid = c.relnamespace
            where n.nspname='public' and not t.tgisinternal;")" "5"

check "indexes for the unpaid-first and date queries exist" \
  "$(query "select count(*) from pg_indexes
            where schemaname='public'
              and indexname in ('jobs_user_date_idx','jobs_user_unpaid_idx',
                                'jobs_user_paid_idx','customers_user_name_live_key',
                                'expenses_user_date_idx','media_job_idx');")" "6"

check "the auto-delete functions exist" \
  "$(query "select count(*) from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
            where n.nspname='public'
              and p.proname in ('sweep_customers','customers_due_for_archive',
                                'retention_interval');")" "3"

# A customer sitting in the Trash must not block that name being reused.
check "the customer-name index is scoped to live rows" \
  "$(query "select count(*) from pg_indexes
            where schemaname='public'
              and indexname='customers_user_name_live_key'
              and indexdef ilike '%deleted_at IS NULL%';")" "1"

if [ "$PROVISION_USER" = "true" ]; then
  check "the sign-in account exists and is confirmed" \
    "$(query "select count(*) from auth.users
              where email_confirmed_at is not null
                and raw_user_meta_data ->> 'username' is not null;")" "1"

  check "it has the identity row password sign-in needs" \
    "$(query "select count(*) from auth.identities i
              join auth.users u on u.id = i.user_id
              where i.provider = 'email' and i.provider_id = u.id::text;")" "1"

  username="$(query "select raw_user_meta_data ->> 'username' from auth.users
                     where raw_user_meta_data ->> 'username' is not null limit 1;")"
  ok "username is \"${username}\""
fi

jobs_count="$(query "select count(*) from public.jobs;")"
customers_count="$(query "select count(*) from public.customers;")"
expenses_count="$(query "select count(*) from public.expenses;")"
printf '\n    rows present: %s customer(s), %s job(s), %s expense(s)\n' \
  "$customers_count" "$jobs_count" "$expenses_count"

if [ "$failures" -gt 0 ]; then
  printf '\n\033[31m%s check(s) failed — the database is not ready.\033[0m\n' "$failures"
  exit 1
fi

printf '\n\033[32mDatabase is ready.\033[0m Sign in with the username above.\n'
