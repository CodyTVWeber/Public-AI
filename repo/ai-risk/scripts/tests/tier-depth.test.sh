#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

depth="$here/../tier-depth.sh"
field() { json_of "$1" | jq -r "$2"; }
json_of() { printf '%s' "$1" | head -n 1; }

shape_repo() {
  local dir="$1"
  new_repo "$dir"
  git -C "$dir" checkout -q -b main
  mkdir -p "$dir/docs" "$dir/locales" "$dir/config" "$dir/src" "$dir/db/migrations" "$dir/.github/workflows"
  printf 'seed\n' > "$dir/README.md"
  printf 'hello\n' > "$dir/docs/guide.md"
  printf '{"greeting":"hi"}\n' > "$dir/locales/en.json"
  printf '{"timeout_ms":1000}\n' > "$dir/config/app.json"
  printf 'export const n = 1;\n' > "$dir/src/app.ts"
  printf 'CREATE TABLE items (id integer);\n' > "$dir/db/migrations/001_items.sql"
  printf 'on: push\n' > "$dir/.github/workflows/ci.yml"
  printf '# AGENTS\n' > "$dir/AGENTS.md"
  git -C "$dir" add -- .
  git -C "$dir" commit -q -m base
  git -C "$dir" checkout -q -b feature
}

run_depth() {
  (cd "$1" && "$depth" main)
}

copy_repo="$TMPROOT/copy"
shape_repo "$copy_repo"
printf 'hello world\n' > "$copy_repo/locales/en.json"
git -C "$copy_repo" add -- locales/en.json
git -C "$copy_repo" commit -q -m copy
out="$(run_depth "$copy_repo")"
assert_eq "fast depth for eligible copy" fast "$(field "$out" .depth)"
assert_eq "fast change path" fast "$(field "$out" .changePath)"
assert_contains "prints Depth trailer" "$out" "Depth: fast"
assert_contains "prints Change-Path trailer" "$out" "Change-Path: fast"

src_repo="$TMPROOT/src"
shape_repo "$src_repo"
printf 'export const n = 2;\n' > "$src_repo/src/app.ts"
git -C "$src_repo" add -- src/app.ts
git -C "$src_repo" commit -q -m app
out="$(run_depth "$src_repo")"
assert_eq "medium depth for app code" medium "$(field "$out" .depth)"
assert_eq "full path for app code" full "$(field "$out" .changePath)"
assert_contains "medium Depth trailer" "$out" "Depth: medium"

ci_repo="$TMPROOT/ci"
shape_repo "$ci_repo"
printf 'on: pull_request\n' > "$ci_repo/.github/workflows/ci.yml"
git -C "$ci_repo" add -- .github/workflows/ci.yml
git -C "$ci_repo" commit -q -m ci
out="$(run_depth "$ci_repo")"
assert_eq "high depth for CI" high "$(field "$out" .depth)"
assert_contains "high Depth trailer" "$out" "Depth: high"

low_docs="$TMPROOT/lowdocs"
shape_repo "$low_docs"
{
  printf '{\n'
  for i in $(seq 1 60); do printf '  "k%s":"v%s",\n' "$i" "$i"; done
  printf '  "end":"x"\n}\n'
} > "$low_docs/locales/en.json"
git -C "$low_docs" add -- locales/en.json
git -C "$low_docs" commit -q -m longdocs
out="$(run_depth "$low_docs")"
assert_eq "low depth when over fast-track line cap" low "$(field "$out" .depth)"
assert_eq "full path when over cap" full "$(field "$out" .changePath)"
assert_contains "low Depth trailer" "$out" "Depth: low"

finish
