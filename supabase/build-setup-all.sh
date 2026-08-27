#!/usr/bin/env bash
#
# Generates supabase/setup-all.sql by concatenating the real schema and
# provisioning scripts.
#
# The Supabase SQL Editor has no filesystem, so `\i` includes are not an
# option — a one-paste setup has to be a genuine concatenation. Generating
# it means the combined file can never drift from the two sources; CI
# re-runs this and fails if the committed copy is stale.
#
#   ./supabase/build-setup-all.sh          # write the file
#   ./supabase/build-setup-all.sh --check  # verify it is up to date

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="$HERE/setup-all.sql"
# The app serves this SQL from a /setup page so it can be copied on a
# phone. Importing a generated module beats reading the file at runtime:
# it is always in the bundle, with no filesystem tracing to get wrong.
TS_TARGET="$HERE/../src/lib/setup-sql.ts"

generate() {
  cat <<'HEADER'
-- =====================================================================
-- Work Log Tracker — complete setup, in one paste
-- ---------------------------------------------------------------------
-- GENERATED FILE. Do not edit by hand.
-- Produced by supabase/build-setup-all.sh from:
--   supabase/schema.sql          (tables, indexes, triggers, RLS)
--   supabase/provision-user.sql  (the sign-in account)
--
-- HOW TO USE
--   1. Open your Supabase project
--   2. SQL Editor -> New query
--   3. Paste this entire file
--   4. Run
--
-- Safe to run more than once. Re-running resets the login password to
-- whatever provision-user.sql currently sets, which is how you change it.
-- =====================================================================


HEADER

  printf '\n-- ####################################################################\n'
  printf -- '-- # 1 of 2 — schema.sql\n'
  printf -- '-- ####################################################################\n\n'
  cat "$HERE/schema.sql"

  printf '\n\n-- ####################################################################\n'
  printf -- '-- # 2 of 2 — provision-user.sql\n'
  printf -- '-- ####################################################################\n\n'
  cat "$HERE/provision-user.sql"
}

# Escapes the three sequences that would break out of a template literal.
escape_for_ts() {
  sed -e 's/\\/\\\\/g' -e 's/`/\\`/g' -e 's/\${/\\${/g'
}

emit_ts() {
  {
    printf '// GENERATED FILE. Do not edit.\n'
    printf '// Produced by supabase/build-setup-all.sh from setup-all.sql.\n'
    printf '// Run that script and commit the result after changing any SQL.\n\n'
    printf '/** Schema plus the sign-in account. Contains the initial password. */\n'
    printf 'export const SETUP_SQL = `'
    generate | escape_for_ts
    printf '`;\n\n'
    # The schema on its own carries no credential of any kind, so it can be
    # served at any time — including to an already-set-up deployment that
    # needs a newer version of it. SETUP_SQL cannot, which is why these are
    # two exports rather than one.
    printf '/** The schema alone. No password in it, so it is safe to show at any time. */\n'
    printf 'export const SCHEMA_SQL = `'
    cat "$HERE/schema.sql" | escape_for_ts
    printf '`;\n'
  } > "$TS_TARGET"
}

if [ "${1:-}" = "--check" ]; then
  if ! diff -q <(generate) "$TARGET" >/dev/null 2>&1; then
    echo "::error title=setup-all.sql is stale::Run ./supabase/build-setup-all.sh and commit the result."
    diff <(generate) "$TARGET" || true
    exit 1
  fi
  emit_ts
  if ! git diff --quiet -- "$TS_TARGET" 2>/dev/null; then
    echo "::error title=setup-sql.ts is stale::Run ./supabase/build-setup-all.sh and commit the result."
    exit 1
  fi
  echo "setup-all.sql and setup-sql.ts are up to date."
  exit 0
fi

generate > "$TARGET"
emit_ts
echo "Wrote $TARGET ($(wc -l < "$TARGET") lines) and $TS_TARGET."
