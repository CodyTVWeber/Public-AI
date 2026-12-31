#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

classify="$here/../classify-tier.sh"
field() { printf '%s' "$1" | jq -r "$2"; }
why_of() { printf '%s' "$1" | jq -r --arg p "$2" '.reasons[] | select(.path == $p) | .why'; }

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

fn_ok="$TMPROOT/fn-ok"
shape_repo "$fn_ok"
commit_sql "$fn_ok" "001_fn.sql" <<'SQL'
CREATE TABLE items (id integer, owner uuid);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_select ON items FOR SELECT TO authenticated USING (owner = auth.uid());
GRANT SELECT ON items TO authenticated;
CREATE FUNCTION public.set_item(p_id integer)
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$ SELECT p_id; $$;
REVOKE ALL ON FUNCTION public.set_item(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO authenticated;
SQL
out="$(classify_main "$fn_ok")"
assert_eq "grant execute on new function is low" low "$(field "$out" .tier)"
assert_contains "grant execute why additive" "$(why_of "$out" db/migrations/001_fn.sql)" "additive"

fn_revoke="$TMPROOT/fn-revoke"
shape_repo "$fn_revoke"
commit_sql "$fn_revoke" "001_fn.sql" <<'SQL'
CREATE FUNCTION public.bump()
RETURNS void
LANGUAGE sql
AS $$ SELECT 1; $$;
REVOKE ALL ON FUNCTION public.bump() FROM PUBLIC, anon;
SQL
out="$(classify_main "$fn_revoke")"
assert_eq "revoke execute from public anon is low" low "$(field "$out" .tier)"
assert_contains "revoke execute why additive" "$(why_of "$out" db/migrations/001_fn.sql)" "additive"

fn_anon="$TMPROOT/fn-anon"
shape_repo "$fn_anon"
commit_sql "$fn_anon" "001_fn.sql" <<'SQL'
CREATE FUNCTION public.set_item(p_id integer)
RETURNS integer
LANGUAGE sql
AS $$ SELECT p_id; $$;
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO anon;
SQL
out="$(classify_main "$fn_anon")"
assert_eq "grant execute to anon is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "grant execute to anon why grant" "$(why_of "$out" db/migrations/001_fn.sql)" "grant"

fn_public="$TMPROOT/fn-public"
shape_repo "$fn_public"
commit_sql "$fn_public" "001_fn.sql" <<'SQL'
CREATE FUNCTION public.set_item(p_id integer)
RETURNS integer
LANGUAGE sql
AS $$ SELECT p_id; $$;
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO public;
SQL
out="$(classify_main "$fn_public")"
assert_eq "grant execute to public is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "grant execute to public why grant" "$(why_of "$out" db/migrations/001_fn.sql)" "grant"

fn_missing="$TMPROOT/fn-missing"
shape_repo "$fn_missing"
commit_sql "$fn_missing" "001_fn.sql" <<'SQL'
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO authenticated;
SQL
out="$(classify_main "$fn_missing")"
assert_eq "grant execute without create is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "grant execute without create why grant" "$(why_of "$out" db/migrations/001_fn.sql)" "grant"

fn_definer="$TMPROOT/fn-definer"
shape_repo "$fn_definer"
commit_sql "$fn_definer" "001_fn.sql" <<'SQL'
CREATE FUNCTION public.set_item(p_id integer)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
AS $$ SELECT p_id; $$;
REVOKE ALL ON FUNCTION public.set_item(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO authenticated;
SQL
out="$(classify_main "$fn_definer")"
assert_eq "security definer stays not low" true "$(field "$out" '.tier != "low"')"
assert_contains "security definer why" "$(why_of "$out" db/migrations/001_fn.sql)" "security definer"

fn_replace="$TMPROOT/fn-replace"
shape_repo "$fn_replace"
commit_sql "$fn_replace" "001_fn.sql" <<'SQL'
CREATE OR REPLACE FUNCTION public.set_item(p_id integer)
RETURNS integer
LANGUAGE sql
AS $$ SELECT p_id; $$;
GRANT EXECUTE ON FUNCTION public.set_item(integer) TO authenticated;
SQL
out="$(classify_main "$fn_replace")"
assert_eq "create or replace function is not low" true "$(field "$out" '.tier != "low"')"
assert_contains "create or replace why" "$(why_of "$out" db/migrations/001_fn.sql)" "replace"

finish
