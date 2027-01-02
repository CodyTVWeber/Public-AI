#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

classify="$here/../classify-tier.sh"
tier() { "$classify" --files "$@" | jq -r .tier; }
field() { printf '%s' "$1" | jq -r "$2"; }

assert_eq "docs low" low "$(tier docs/guide.md)"
assert_eq "tests low" low "$(tier tests/a.test.ts src/b_test.go)"
assert_eq "styling low" low "$(tier src/app.css)"
assert_eq "config value low" low "$(tier config/app.json)"
assert_eq "locales copy low" low "$(tier locales/en.json)"
assert_eq "app code medium" medium "$(tier src/service/orders.ts)"
assert_eq "unmatched medium" medium "$(tier something.weird)"
assert_eq "latest is not a test" medium "$(tier src/latest.ts)"
assert_eq "author is not auth" medium "$(tier src/author.ts)"
assert_eq "auth high" high "$(tier src/auth/login.ts)"
assert_eq "migration path high without diff" high "$(tier db/migrations/001_add.sql)"
assert_eq "workflow high" high "$(tier .github/workflows/ci.yml)"
assert_eq "git hook high" high "$(tier .githooks/pre-commit)"
assert_eq "manifest high" high "$(tier package.json)"
assert_eq "agent rules high" high "$(tier AGENTS.md)"
assert_eq "skill high" high "$(tier skills/x/SKILL.md)"
assert_eq "policy file high" high "$(tier docs/rules/ai-merge-policy.md)"
assert_eq "env file high" high "$(tier .env.production)"
assert_eq "env example not secret" medium "$(tier .env.example)"
assert_eq "highest wins" high "$(tier docs/guide.md src/auth/login.ts src/app.ts)"
assert_eq "medium over low" medium "$(tier docs/guide.md src/app.ts)"
assert_eq "data store script high" high "$(tier scripts/restore-db.sh)"
assert_eq "lockfile medium" medium "$(tier package-lock.json)"
assert_eq "empty list low" low "$(tier)"
out="$("$classify" --files 'dir with space/a.css' src/auth/x.ts)"
assert_eq "space path kept" "dir with space/a.css" "$(field "$out" '.reasons[0].path')"
assert_eq "reason has why" true "$(field "$out" '.reasons[1].why | length > 0')"
assert_eq "policy embedded" conservative "$(field "$out" .policy.profile)"
assert_contains "approver text" "$(field "$out" .approver)" "approval"

repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
mkdir -p "$repo/docs/rules" "$repo/src"
printf 'Merge policy: balanced\n' > "$repo/docs/rules/ai-merge-policy.md"
printf 'x\n' > "$repo/README.md"
printf 'code\n' > "$repo/src/app.ts"
git -C "$repo" add -- .
git -C "$repo" commit -q -m base
git -C "$repo" checkout -q -b feature
printf 'y\n' >> "$repo/README.md"
printf 'more\n' >> "$repo/src/app.ts"
git -C "$repo" add -- src/app.ts
git -C "$repo" commit -q -m change
out="$(cd "$repo" && "$classify" main)"; rc=$?
assert_rc "base mode ok" 0 $rc
assert_eq "base mode unknown app shape stays medium" medium "$(field "$out" .tier)"
assert_eq "base mode policy from repo" balanced "$(field "$out" .policy.profile)"
mkdir -p "$repo/.github/workflows"
printf 'on: push\n' > "$repo/.github/workflows/ci.yml"
out="$(cd "$repo" && "$classify" main)"
assert_eq "untracked file counted" high "$(field "$out" .tier)"
out="$(cd "$repo" && "$classify" no-such-ref 2>&1)"; assert_rc "bad base exits 3" 3 $?
out="$("$classify" --bogus 2>&1)"; assert_rc "bad flag" 2 $?

shape_repo() {
  local dir="$1"
  new_repo "$dir"
  git -C "$dir" checkout -q -b main
  mkdir -p "$dir/db/migrations" "$dir/src" "$dir/.github/workflows"
  printf 'seed\n' > "$dir/README.md"
  printf 'export const n = 1;\n' > "$dir/src/app.ts"
  git -C "$dir" add -- .
  git -C "$dir" commit -q -m base
  git -C "$dir" checkout -q -b feature
}

why_of() { printf '%s' "$1" | jq -r --arg p "$2" '.reasons[] | select(.path == $p) | .why'; }
tier_of() { printf '%s' "$1" | jq -r --arg p "$2" '.reasons[] | select(.path == $p) | .tier'; }

add_tbl="$TMPROOT/add-table"
shape_repo "$add_tbl"
cat > "$add_tbl/db/migrations/001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
SQL
git -C "$add_tbl" add -- db/migrations/001_items.sql
git -C "$add_tbl" commit -q -m table
out="$(cd "$add_tbl" && "$classify" main)"
assert_eq "additive table is low" low "$(field "$out" .tier)"
assert_eq "additive table file low" low "$(tier_of "$out" db/migrations/001_items.sql)"
assert_contains "additive table reason" "$(why_of "$out" db/migrations/001_items.sql)" "additive"

add_col="$TMPROOT/add-col"
shape_repo "$add_col"
cat > "$add_col/db/migrations/001_note.sql" <<'SQL'
ALTER TABLE items ADD COLUMN note text;
SQL
git -C "$add_col" add -- db/migrations/001_note.sql
git -C "$add_col" commit -q -m col
out="$(cd "$add_col" && "$classify" main)"
assert_eq "nullable column is low" low "$(field "$out" .tier)"
assert_contains "nullable column reason" "$(why_of "$out" db/migrations/001_note.sql)" "additive"

not_null="$TMPROOT/not-null"
shape_repo "$not_null"
cat > "$not_null/db/migrations/001_req.sql" <<'SQL'
ALTER TABLE items ADD COLUMN code text NOT NULL DEFAULT '';
-- rollback: ALTER TABLE items DROP COLUMN code;
SQL
git -C "$not_null" add -- db/migrations/001_req.sql
git -C "$not_null" commit -q -m req
out="$(cd "$not_null" && "$classify" main)"
assert_eq "not null with default is high" high "$(field "$out" .tier)"
assert_contains "not null reason" "$(why_of "$out" db/migrations/001_req.sql)" "NOT NULL"

drop_tbl="$TMPROOT/drop-tbl"
shape_repo "$drop_tbl"
cat > "$drop_tbl/db/migrations/001_drop.sql" <<'SQL'
DROP TABLE items;
-- rollback: CREATE TABLE items (id integer);
SQL
git -C "$drop_tbl" add -- db/migrations/001_drop.sql
git -C "$drop_tbl" commit -q -m drop
out="$(cd "$drop_tbl" && "$classify" main)"
assert_eq "drop is high" high "$(field "$out" .tier)"
assert_contains "drop reason" "$(why_of "$out" db/migrations/001_drop.sql)" "drop"

rename_col="$TMPROOT/rename-col"
shape_repo "$rename_col"
cat > "$rename_col/db/migrations/001_rename.sql" <<'SQL'
ALTER TABLE items RENAME COLUMN note TO body;
-- rollback: ALTER TABLE items RENAME COLUMN body TO note;
SQL
git -C "$rename_col" add -- db/migrations/001_rename.sql
git -C "$rename_col" commit -q -m rename
out="$(cd "$rename_col" && "$classify" main)"
assert_eq "rename is high" high "$(field "$out" .tier)"
assert_contains "rename reason" "$(why_of "$out" db/migrations/001_rename.sql)" "rename"

ci_triv="$TMPROOT/ci-triv"
shape_repo "$ci_triv"
printf 'on: push\n' > "$ci_triv/.github/workflows/ci.yml"
git -C "$ci_triv" add -- .github/workflows/ci.yml
git -C "$ci_triv" commit -q -m ci
out="$(cd "$ci_triv" && "$classify" main)"
assert_eq "protected ci stays high" high "$(field "$out" .tier)"
assert_eq "protected ci file high" high "$(tier_of "$out" .github/workflows/ci.yml)"
assert_contains "protected ci reason" "$(why_of "$out" .github/workflows/ci.yml)" "protected"

unk="$TMPROOT/unknown"
shape_repo "$unk"
printf 'export const n = 2;\n' > "$unk/src/app.ts"
git -C "$unk" add -- src/app.ts
git -C "$unk" commit -q -m edit
out="$(cd "$unk" && "$classify" main)"
assert_eq "unknown shape falls back to path" medium "$(field "$out" .tier)"
assert_contains "unknown shape reason names path" "$(why_of "$out" src/app.ts)" "application"

orphan="$TMPROOT/orphan"
shape_repo "$orphan"
printf 'export function unused() { return 1; }\n' > "$orphan/src/fresh.ts"
git -C "$orphan" add -- src/fresh.ts
git -C "$orphan" commit -q -m fresh
out="$(cd "$orphan" && "$classify" main)"
assert_eq "new file with no importers is low" low "$(field "$out" .tier)"
assert_contains "no importers reason" "$(why_of "$out" src/fresh.ts)" "no callers"

contract="$TMPROOT/contract"
new_repo "$contract"
git -C "$contract" checkout -q -b main
mkdir -p "$contract/src"
printf 'seed\n' > "$contract/README.md"
printf 'export const n = 1;\n' > "$contract/src/app.ts"
printf 'export const gone = 1;\n' > "$contract/src/gone.ts"
git -C "$contract" add -- .
git -C "$contract" commit -q -m base
git -C "$contract" checkout -q -b feature
git -C "$contract" rm -q src/gone.ts
git -C "$contract" commit -q -m "$(printf 'drop\n\nGraceful-Step: contract (#100)\n')"
out="$(cd "$contract" && "$classify" main)"
assert_eq "declared code contract is low" low "$(field "$out" .tier)"
assert_contains "contract reason" "$(why_of "$out" src/gone.ts)" "contract"

no_trailer="$TMPROOT/no-trailer"
new_repo "$no_trailer"
git -C "$no_trailer" checkout -q -b main
mkdir -p "$no_trailer/src"
printf 'seed\n' > "$no_trailer/README.md"
printf 'export const n = 1;\n' > "$no_trailer/src/app.ts"
printf 'export const gone = 1;\n' > "$no_trailer/src/gone.ts"
git -C "$no_trailer" add -- .
git -C "$no_trailer" commit -q -m base
git -C "$no_trailer" checkout -q -b feature
git -C "$no_trailer" rm -q src/gone.ts
git -C "$no_trailer" commit -q -m drop
out="$(cd "$no_trailer" && "$classify" main)"
assert_eq "deletion without contract trailer stays path tier" medium "$(field "$out" .tier)"

finish
