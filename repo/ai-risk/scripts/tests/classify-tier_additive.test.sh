#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

classify="$here/../classify-tier.sh"
field() { printf '%s' "$1" | jq -r "$2"; }
why_of() { printf '%s' "$1" | jq -r --arg p "$2" '.reasons[] | select(.path == $p) | .why'; }
tier_of() { printf '%s' "$1" | jq -r --arg p "$2" '.reasons[] | select(.path == $p) | .tier'; }

shape_repo() {
  local dir="$1"
  new_repo "$dir"
  git -C "$dir" checkout -q -b main
  mkdir -p "$dir/db/migrations" "$dir/src"
  printf 'seed\n' > "$dir/README.md"
  printf 'export const n = 1;\n' > "$dir/src/app.ts"
  git -C "$dir" add -- .
  git -C "$dir" commit -q -m base
  git -C "$dir" checkout -q -b feature
}

commit_sql() {
  local dir="$1" name="$2"
  cat > "$dir/db/migrations/$name"
  git -C "$dir" add -- "db/migrations/$name"
  git -C "$dir" commit -q -m sql
}

classify_main() {
  (cd "$1" && "$classify" main)
}

ac1="$TMPROOT/ac1"
shape_repo "$ac1"
commit_sql "$ac1" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer, owner text);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_owner ON items FOR ALL TO authenticated USING (owner = current_user) WITH CHECK (owner = current_user);
SQL
out="$(classify_main "$ac1")"
assert_eq "AC-1 additive SQL with RLS is low" low "$(field "$out" .tier)"
assert_eq "AC-1 file low" low "$(tier_of "$out" db/migrations/001_items.sql)"
assert_contains "AC-1 why additive" "$(why_of "$out" db/migrations/001_items.sql)" "additive"

ac2="$TMPROOT/ac2"
shape_repo "$ac2"
commit_sql "$ac2" "001_ledger.sql" <<'SQL'
CREATE TABLE ledger.items (id integer);
SQL
out="$(classify_main "$ac2")"
assert_eq "AC-2 missing RLS is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-2 why names row level security" "$(why_of "$out" db/migrations/001_ledger.sql)" "row level security"

ac3="$TMPROOT/ac3"
shape_repo "$ac3"
commit_sql "$ac3" "001_alter.sql" <<'SQL'
ALTER TABLE items ALTER COLUMN note TYPE text;
SQL
out="$(classify_main "$ac3")"
assert_eq "AC-3 alter existing is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-3 why names alter" "$(why_of "$out" db/migrations/001_alter.sql)" "alter"

ac4="$TMPROOT/ac4"
shape_repo "$ac4"
commit_sql "$ac4" "001_drop.sql" <<'SQL'
DROP TABLE items;
SQL
out="$(classify_main "$ac4")"
assert_eq "AC-4 drop is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-4 why names drop" "$(why_of "$out" db/migrations/001_drop.sql)" "drop"

ac5="$TMPROOT/ac5"
shape_repo "$ac5"
commit_sql "$ac5" "001_replace.sql" <<'SQL'
CREATE OR REPLACE FUNCTION bump() RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$;
SQL
out="$(classify_main "$ac5")"
assert_eq "AC-5 replace function is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-5 why names replace" "$(why_of "$out" db/migrations/001_replace.sql)" "replace"

ac6="$TMPROOT/ac6"
shape_repo "$ac6"
commit_sql "$ac6" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
SQL
printf 'export const n = 2;\n' > "$ac6/src/app.ts"
git -C "$ac6" add -- src/app.ts
git -C "$ac6" commit -q -m app
out="$(classify_main "$ac6")"
assert_eq "AC-6 mixed files are not low" true "$(field "$out" '.tier != "low"')"
assert_eq "AC-6 migration file still low" low "$(tier_of "$out" db/migrations/001_items.sql)"

ac7="$TMPROOT/ac7"
shape_repo "$ac7"
commit_sql "$ac7" "001_trigger.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER items_touch BEFORE INSERT ON items FOR EACH ROW EXECUTE FUNCTION bump();
SQL
out="$(classify_main "$ac7")"
assert_eq "AC-7 unknown SQL is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-7 why names unknown" "$(why_of "$out" db/migrations/001_trigger.sql)" "unknown"

ac10="$TMPROOT/ac10"
shape_repo "$ac10"
commit_sql "$ac10" "001_grant.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON items TO anon;
SQL
out="$(classify_main "$ac10")"
assert_eq "AC-10 grant to anon is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-10 why names grant" "$(why_of "$out" db/migrations/001_grant.sql)" "grant"

ac11="$TMPROOT/ac11"
shape_repo "$ac11"
commit_sql "$ac11" "001_open.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_open ON items FOR SELECT TO authenticated USING (true);
SQL
out="$(classify_main "$ac11")"
assert_eq "AC-11 using true is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "AC-11 why names true" "$(why_of "$out" db/migrations/001_open.sql)" "true"

finish
