#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

track="$here/../fast-track.sh"
json_of() { printf '%s' "$1" | head -n 1; }
field() { json_of "$1" | jq -r "$2"; }

shape_repo() {
  local dir="$1"
  new_repo "$dir"
  git -C "$dir" checkout -q -b main
  mkdir -p "$dir/docs" "$dir/locales" "$dir/config" "$dir/src" "$dir/db/migrations" "$dir/.github/workflows" "$dir/.ai"
  printf 'seed\n' > "$dir/README.md"
  printf 'hello\n' > "$dir/docs/guide.md"
  printf '{"greeting":"hi"}\n' > "$dir/locales/en.json"
  printf '{"timeout_ms":1000}\n' > "$dir/config/app.json"
  printf 'export const n = 1;\n' > "$dir/src/app.ts"
  printf 'CREATE TABLE items (id integer);\n' > "$dir/db/migrations/001_items.sql"
  printf 'on: push\n' > "$dir/.github/workflows/ci.yml"
  printf '# AGENTS\n' > "$dir/AGENTS.md"
  printf '{"name":"lock"}\n' > "$dir/package-lock.json"
  git -C "$dir" add -- .
  git -C "$dir" commit -q -m base
  git -C "$dir" checkout -q -b feature
}

run_track() {
  (cd "$1" && "$track" main)
}

copy_repo="$TMPROOT/copy"
shape_repo "$copy_repo"
printf 'hello world\n' > "$copy_repo/locales/en.json"
git -C "$copy_repo" add -- locales/en.json
git -C "$copy_repo" commit -q -m copy
out="$(run_track "$copy_repo")"
assert_eq "eligible copy tweak" true "$(field "$out" .eligible)"
assert_eq "copy change path fast" fast "$(field "$out" .changePath)"
assert_contains "copy prints trailer" "$out" "Change-Path: fast"

config_repo="$TMPROOT/config"
shape_repo "$config_repo"
printf '{"timeout_ms":2000}\n' > "$config_repo/config/app.json"
git -C "$config_repo" add -- config/app.json
git -C "$config_repo" commit -q -m config
out="$(run_track "$config_repo")"
assert_eq "eligible config value" true "$(field "$out" .eligible)"
assert_eq "config change path fast" fast "$(field "$out" .changePath)"

cap_repo="$TMPROOT/cap"
shape_repo "$cap_repo"
{
  printf '{\n'
  for i in $(seq 1 60); do printf '  "k%s":"v%s",\n' "$i" "$i"; done
  printf '  "end":"x"\n}\n'
} > "$cap_repo/locales/en.json"
git -C "$cap_repo" add -- locales/en.json
git -C "$cap_repo" commit -q -m overcap
out="$(run_track "$cap_repo")"
assert_eq "over the line cap" false "$(field "$out" .eligible)"
assert_eq "cap change path full" full "$(field "$out" .changePath)"
assert_eq "cap fails line_cap" false "$(field "$out" '.reasons[] | select(.check=="line_cap") | .ok')"

lock_repo="$TMPROOT/lock"
shape_repo "$lock_repo"
printf '{"name":"lock2"}\n' > "$lock_repo/package-lock.json"
git -C "$lock_repo" add -- package-lock.json
git -C "$lock_repo" commit -q -m lock
out="$(run_track "$lock_repo")"
assert_eq "lockfile ineligible" false "$(field "$out" .eligible)"
assert_eq "lock fails deny" false "$(field "$out" '.reasons[] | select(.check=="deny") | .ok')"

mig_repo="$TMPROOT/mig"
shape_repo "$mig_repo"
printf 'ALTER TABLE items ADD COLUMN note text;\n' > "$mig_repo/db/migrations/002_note.sql"
git -C "$mig_repo" add -- db/migrations/002_note.sql
git -C "$mig_repo" commit -q -m mig
out="$(run_track "$mig_repo")"
assert_eq "migration ineligible" false "$(field "$out" .eligible)"
assert_eq "migration fails deny" false "$(field "$out" '.reasons[] | select(.check=="deny") | .ok')"

ci_repo="$TMPROOT/ci"
shape_repo "$ci_repo"
printf 'on: pull_request\n' > "$ci_repo/.github/workflows/ci.yml"
git -C "$ci_repo" add -- .github/workflows/ci.yml
git -C "$ci_repo" commit -q -m ci
out="$(run_track "$ci_repo")"
assert_eq "CI file ineligible" false "$(field "$out" .eligible)"
assert_eq "CI fails deny" false "$(field "$out" '.reasons[] | select(.check=="deny") | .ok')"

agents_repo="$TMPROOT/agents"
shape_repo "$agents_repo"
printf '# AGENTS\nextra\n' > "$agents_repo/AGENTS.md"
git -C "$agents_repo" add -- AGENTS.md
git -C "$agents_repo" commit -q -m agents
out="$(run_track "$agents_repo")"
assert_eq "AGENTS.md ineligible" false "$(field "$out" .eligible)"
assert_eq "AGENTS fails deny" false "$(field "$out" '.reasons[] | select(.check=="deny") | .ok')"

src_repo="$TMPROOT/src"
shape_repo "$src_repo"
printf 'export const n = 2;\n' > "$src_repo/src/app.ts"
git -C "$src_repo" add -- src/app.ts
git -C "$src_repo" commit -q -m src
out="$(run_track "$src_repo")"
assert_eq "non-allowlisted source ineligible" false "$(field "$out" .eligible)"
assert_eq "source fails allowlist" false "$(field "$out" '.reasons[] | select(.check=="allowlist") | .ok')"
assert_contains "source prints full trailer" "$out" "Change-Path: full"

finish
