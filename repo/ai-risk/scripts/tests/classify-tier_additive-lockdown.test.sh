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

policy_uid="$TMPROOT/policy-uid"
shape_repo "$policy_uid"
commit_sql "$policy_uid" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer, owner uuid);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_select ON items FOR SELECT TO authenticated USING (owner = auth.uid());
CREATE POLICY items_insert ON items FOR INSERT TO authenticated WITH CHECK (owner = auth.uid());
CREATE POLICY items_update ON items FOR UPDATE TO authenticated USING (owner = auth.uid()) WITH CHECK (owner = auth.uid());
CREATE POLICY items_delete ON items FOR DELETE TO authenticated USING (owner = auth.uid());
SQL
out="$(classify_main "$policy_uid")"
assert_eq "policy auth.uid is low" low "$(field "$out" .tier)"
assert_contains "policy auth.uid why additive" "$(why_of "$out" db/migrations/001_items.sql)" "additive"

grant_rls="$TMPROOT/grant-rls"
shape_repo "$grant_rls"
commit_sql "$grant_rls" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer, owner uuid);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_select ON items FOR SELECT TO authenticated USING (owner = auth.uid());
GRANT SELECT ON items TO authenticated;
SQL
out="$(classify_main "$grant_rls")"
assert_eq "grant authenticated with RLS is low" low "$(field "$out" .tier)"
assert_contains "grant authenticated with RLS why additive" "$(why_of "$out" db/migrations/001_items.sql)" "additive"

grant_open="$TMPROOT/grant-open"
shape_repo "$grant_open"
commit_sql "$grant_open" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
GRANT SELECT ON items TO authenticated;
SQL
out="$(classify_main "$grant_open")"
assert_eq "grant authenticated without RLS is not low" true "$(field "$out" '.tier != "low"')"

auth_ddl="$TMPROOT/auth-ddl"
shape_repo "$auth_ddl"
commit_sql "$auth_ddl" "001_auth.sql" <<'SQL'
CREATE TABLE auth.users (id integer);
SQL
out="$(classify_main "$auth_ddl")"
assert_eq "create table auth.users is not low" true "$(field "$out" '.tier != "low"')"

storage_ddl="$TMPROOT/storage-ddl"
shape_repo "$storage_ddl"
commit_sql "$storage_ddl" "001_storage.sql" <<'SQL'
ALTER TABLE storage.objects ADD COLUMN note text;
SQL
out="$(classify_main "$storage_ddl")"
assert_eq "alter storage.objects is not low" true "$(field "$out" '.tier != "low"')"

schema_from="$TMPROOT/schema-from"
shape_repo "$schema_from"
commit_sql "$schema_from" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer, owner uuid);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_select ON items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profile_roles WHERE profile_id = auth.uid()));
GRANT SELECT ON items TO authenticated;
SQL
out="$(classify_main "$schema_from")"
assert_eq "policy FROM public.profile_roles is low" low "$(field "$out" .tier)"
assert_contains "policy FROM public.profile_roles why additive" "$(why_of "$out" db/migrations/001_items.sql)" "additive"

policy_public="$TMPROOT/policy-public"
shape_repo "$policy_public"
commit_sql "$policy_public" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY items_open ON items FOR SELECT TO public USING (owner = auth.uid());
SQL
out="$(classify_main "$policy_public")"
assert_eq "policy TO public is not low" true "$(field "$out" '.tier != "low"')"

grant_public="$TMPROOT/grant-public"
shape_repo "$grant_public"
commit_sql "$grant_public" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON items TO public;
SQL
out="$(classify_main "$grant_public")"
assert_eq "grant TO public is not low" true "$(field "$out" '.tier != "low"')"

grant_anon="$TMPROOT/grant-anon"
shape_repo "$grant_anon"
commit_sql "$grant_anon" "001_items.sql" <<'SQL'
CREATE TABLE items (id integer);
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON items TO anon;
SQL
out="$(classify_main "$grant_anon")"
assert_eq "grant TO anon is not low" true "$(field "$out" '.tier != "low"')"

finish
