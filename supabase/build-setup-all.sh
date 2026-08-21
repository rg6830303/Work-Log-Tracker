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

if [ "${1:-}" = "--check" ]; then
  if ! diff -q <(generate) "$TARGET" >/dev/null 2>&1; then
    echo "::error title=setup-all.sql is stale::Run ./supabase/build-setup-all.sh and commit the result."
    diff <(generate) "$TARGET" || true
    exit 1
  fi
  echo "setup-all.sql is up to date."
  exit 0
fi

generate > "$TARGET"
echo "Wrote $TARGET ($(wc -l < "$TARGET") lines)."
