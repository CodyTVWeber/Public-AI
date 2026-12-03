#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"

tool="$here/../define.sh"
skill_root="$here/../.."
repo="$(cd "$here/../../../../../../" && pwd)"

run() { out="$("$tool" "$@" 2>&1)"; rc=$?; }

run --type ui --where local
assert_rc "ui local" 0 "$rc"
assert_eq "ui local route" pr-proof "$(jq -r .route <<<"$out")"
assert_eq "ui local status" defined "$(jq -r .status <<<"$out")"
assert_eq "cross_layer solved" false "$(jq -r .cross_layer.solved <<<"$out")"
assert_eq "cross_layer status" flagged "$(jq -r .cross_layer.status <<<"$out")"

run --type ui --where deployed
assert_rc "ui deployed" 0 "$rc"
assert_eq "ui deployed route" logging "$(jq -r .route <<<"$out")"
assert_eq "ui deployed evidence" "log image" "$(jq -r '.evidence | join(" ")' <<<"$out")"
ui_local="$("$tool" --type ui --where local)"
assert_eq "ui success matches local" "$(jq -c .success <<<"$ui_local")" "$(jq -c .success <<<"$out")"

run --type database --where local
assert_rc "database local" 0 "$rc"
steps="$(jq -r '.steps | join(" ")' <<<"$out")"
assert_eq "database local steps" "BEFORE APPLIED AFTER ROLLED_BACK" "$steps"

run --type database --where deployed
assert_rc "database deployed" 0 "$rc"
assert_eq "database deployed read_only" true "$(jq .read_only <<<"$out")"
assert_eq "database deployed route" emulate-human-steps "$(jq -r .route <<<"$out")"
steps="$(jq -r '.steps | join(" ")' <<<"$out")"
assert_eq "database deployed steps" "BASELINE AFTER" "$steps"
assert_not_contains "no APPLIED in deployed steps" "$steps" "APPLIED"
assert_not_contains "no ROLLED_BACK in deployed steps" "$steps" "ROLLED_BACK"

run --type backend --where deployed
assert_rc "backend deployed" 0 "$rc"
assert_eq "backend status" noted "$(jq -r .status <<<"$out")"
assert_eq "backend trace_id" true "$(jq .trace_id <<<"$out")"
assert_not_contains "backend no success" "$out" '"success"'

run --type client --where deployed
assert_rc "client deployed" 0 "$rc"
assert_eq "client status" noted "$(jq -r .status <<<"$out")"
assert_eq "client route" logging "$(jq -r .route <<<"$out")"

run --type edge --where local
assert_rc "edge local" 0 "$rc"
assert_eq "edge local route" pr-proof "$(jq -r .route <<<"$out")"
assert_eq "edge local status" noted "$(jq -r .status <<<"$out")"
ev="$(jq -r '.evidence | join(" ")' <<<"$out")"
assert_contains "edge evidence script" "$ev" "script"
assert_contains "edge evidence diagram" "$ev" "diagram"
assert_not_contains "edge no success" "$out" '"success"'

ui_ev="$(jq -r '.evidence | join(" ")' <<<"$("$tool" --type ui --where local)")"
assert_contains "ui local diagram" "$ui_ev" "diagram"

defs="$here/../definitions.json"
while IFS= read -r t; do
  [ -n "$t" ] || continue
  run --type "$t" --where local
  assert_rc "type $t local" 0 "$rc"
done < <(jq -r '.types | keys[]' "$defs")

for args in "--type no-such --where deployed" "--where side" "--type ui --where" \
  "--bogus"; do
  run $args
  assert_rc "invalid: $args" 2 "$rc"
done

run --help
assert_rc "help" 0 "$rc"
assert_contains "help names ui" "$out" "ui"
assert_contains "help names deployed" "$out" "deployed"

md_files=(
  "$skill_root/success.md"
  "$repo/skills/development/build/verify-change/verify-change.md"
  "$repo/skills/development/ship/monitor/monitor.md"
  "$repo/skills/development/build/verify-ui/verify-ui.md"
  "$repo/skills/development/build/verify-database/verify-database.md"
  "$repo/skills/development/ship/monitor-ui/monitor-ui.md"
  "$repo/skills/development/ship/monitor-database/monitor-database.md"
  "$skill_root/references/edge.md"
)
while IFS= read -r sentence; do
  [ -n "$sentence" ] || continue
  for f in "${md_files[@]}"; do
    assert_not_contains "success sentence absent from $(basename "$f")" "$(cat "$f")" "$sentence"
  done
done < <(jq -r '.types[] | select(.success) | .success[]' "$defs")

finish