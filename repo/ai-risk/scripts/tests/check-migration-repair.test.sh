#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

check="$here/../check-migration-repair.sh"
classify="$here/../classify-tier.sh"

out="$("$check" --help)"; rc=$?
assert_rc "help exits 0" 0 $rc
assert_contains "help names trailers" "$out" "Repair-Approved-By"

repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
mkdir -p "$repo/db/migrations" "$repo/scripts"
printf 'seed\n' > "$repo/README.md"
cat > "$repo/db/migrations/001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
SQL
git -C "$repo" add -- .
git -C "$repo" commit -q -m base
git -C "$repo" checkout -q -b feature

cat > "$repo/db/migrations/002_note.sql" <<'SQL'
ALTER TABLE items ADD COLUMN note text;
SQL
git -C "$repo" add -- db/migrations/002_note.sql
git -C "$repo" commit -q -m add
out="$(cd "$repo" && "$check" main)"; rc=$?
assert_rc "new migration skips repair gate" 0 $rc
assert_eq "new migration not repair" false "$(printf '%s' "$out" | jq -r .repair)"
out="$(cd "$repo" && "$classify" main)"
assert_eq "new migration stays low" low "$(printf '%s' "$out" | jq -r .tier)"

printf 'CREATE TABLE items (id integer PRIMARY KEY);\nALTER TABLE items ENABLE ROW LEVEL SECURITY;\n' \
  > "$repo/db/migrations/001_items.sql"
git -C "$repo" add -- db/migrations/001_items.sql
git -C "$repo" commit -q -m 'edit committed migration'
out="$(cd "$repo" && "$check" main)"; rc=$?
assert_rc "repair without trailers fails" 1 $rc
assert_eq "repair flagged" true "$(printf '%s' "$out" | jq -r .repair)"
assert_contains "missing approval" "$(printf '%s' "$out" | jq -r '.missing|join(",")')" "Repair-Approved-By"
assert_contains "missing backup" "$(printf '%s' "$out" | jq -r '.missing|join(",")')" "Backup"
out="$(cd "$repo" && "$classify" main)"
assert_eq "repair without trailers is high" high "$(printf '%s' "$out" | jq -r .tier)"
assert_contains "repair why" "$(printf '%s' "$out" | jq -r '.reasons[]|select(.path|test("001_items"))|.why')" "repair"

git -C "$repo" commit --amend -q -m "$(printf 'edit committed migration\n\nRepair-Approved-By: owner\nBackup: backup-ref-1\n')"
out="$(cd "$repo" && "$check" main)"; rc=$?
assert_rc "repair with trailers passes" 0 $rc
assert_eq "approved" true "$(printf '%s' "$out" | jq -r .approved)"
out="$(cd "$repo" && "$classify" main)"
assert_eq "approved repair stays high" high "$(printf '%s' "$out" | jq -r .tier)"

git -C "$repo" checkout -q main
git -C "$repo" checkout -q -b cmd-repair
printf 'tool migration repair --status applied 20240101000000\n' > "$repo/scripts/fix-history.sh"
git -C "$repo" add -- scripts/fix-history.sh
git -C "$repo" commit -q -m 'history command'
out="$(cd "$repo" && "$check" main)"; rc=$?
assert_rc "repair command without trailers fails" 1 $rc
assert_eq "command is repair" true "$(printf '%s' "$out" | jq -r .repair)"

finish
