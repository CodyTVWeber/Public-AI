#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"

tool="$here/../window.sh"
start=2026-01-01T00:00:00Z

run() { out="$("$tool" "$@" 2>&1)"; rc=$?; }

run --duration 2h --cadence 30m --start "$start"
assert_rc "hours and minutes" 0 "$rc"
assert_eq "tick count includes tick 0" 5 "$(jq .tick_count <<<"$out")"
assert_eq "first tick is the start" "$start" "$(jq -r '.ticks[0]' <<<"$out")"
assert_eq "last tick is the end" 2026-01-01T02:00:00Z "$(jq -r '.ticks[-1]' <<<"$out")"
assert_eq "end" 2026-01-01T02:00:00Z "$(jq -r .end <<<"$out")"
assert_eq "cadence seconds" 1800 "$(jq .cadence_seconds <<<"$out")"
assert_eq "not capped" false "$(jq .capped <<<"$out")"

run --duration 1d --cadence 6h --start "$start"
assert_eq "day form" 5 "$(jq .tick_count <<<"$out")"
assert_eq "day end" 2026-01-02T00:00:00Z "$(jq -r .end <<<"$out")"

run --duration 90s --cadence 30s --start "$start"
assert_eq "seconds form" 4 "$(jq .tick_count <<<"$out")"

run --duration 100m --cadence 30m --start "$start"
assert_eq "partial last interval drops" 4 "$(jq .tick_count <<<"$out")"

run --duration 1h --start "$start"
assert_eq "1h at default cadence 10m" 7 "$(jq .tick_count <<<"$out")"
assert_eq "not forever" false "$(jq .forever <<<"$out")"

run --duration 30d --cadence 1m --start "$start"
assert_rc "capped plan is ok" 0 "$rc"
assert_eq "capped at 288" 288 "$(jq '.ticks | length' <<<"$out")"
assert_eq "capped flag" true "$(jq .capped <<<"$out")"

run --duration 1h
assert_rc "start defaults to the clock" 0 "$rc"
assert_eq "clock tick count" 7 "$(jq .tick_count <<<"$out")"

run
assert_rc "absent duration refused" 2 "$rc"
run --start "$start"
assert_rc "absent duration with start refused" 2 "$rc"
run --duration forever --start "$start"
assert_rc "forever unconfirmed refused" 2 "$rc"
run --duration 1h --forever-confirmed --start "$start"
assert_rc "confirm flag without forever" 0 "$rc"
assert_eq "confirm flag keeps bound" 2026-01-01T01:00:00Z "$(jq -r .end <<<"$out")"
run --duration forever --forever-confirmed --cadence 1h --start "$start"
assert_rc "forever confirmed" 0 "$rc"
assert_eq "forever flag" true "$(jq .forever <<<"$out")"
assert_eq "forever end null" null "$(jq .end <<<"$out")"
assert_eq "forever first page capped" 288 "$(jq .tick_count <<<"$out")"

for args in "--duration 2x" "--duration h" "--duration 0m" "--cadence 0s" "--duration 10m --cadence 1h" \
  "--start 2026-02-30T00:00:00Z" "--start yesterday" "--bogus" "--duration" "--duration 0s" "--duration 0"; do
  run $args
  assert_rc "invalid: $args" 2 "$rc"
done

run -h
assert_rc "help" 0 "$rc"
assert_contains "help names the cap" "$out" "288"
assert_contains "help says duration required" "$out" "required"

for args in "--forever-confirmed" "--forever-confirmed --start $start" "--duration 0m --forever-confirmed" \
  "--duration 0 --forever-confirmed" "--duration Forever --forever-confirmed"; do
  run $args
  assert_rc "refused even when confirmed: $args" 2 "$rc"
done
run --duration forever --cadence 1h --start "$start"
assert_contains "unconfirmed forever names the flag" "$out" "--forever-confirmed"

finish
