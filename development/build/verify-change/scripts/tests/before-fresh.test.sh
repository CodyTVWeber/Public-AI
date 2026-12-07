#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../before-fresh.sh"
r="$TMPROOT/repo"
new_repo "$r"
g() { git -C "$r" "$@"; }
printf 'a\n' > "$r/a.txt"; printf 'b\n' > "$r/b.txt"
g add -A; g commit -qm base
g branch -M main
base="$(g rev-parse HEAD)"

ev="$TMPROOT/ev"
mkdir -p "$ev"
printf 'png\n' > "$ev/home.png"
jq -nc --arg s "$base" '{base_sha:$s,captured_at:"2026-12-07T00:00:00Z",files:["home.png"]}' > "$ev/before.json"

g checkout -qb feat
printf 'a2\n' > "$r/a.txt"; g commit -qam change-a

out="$("$tool" "$ev/before.json" main --repo "$r")"; rc=$?
assert_rc "base unchanged reuses" 0 $rc
assert_eq "reuse true" true "$(jq -r .reuse <<<"$out")"
assert_eq "touched listed" a.txt "$(jq -r '.touched | join(",")' <<<"$out")"

g checkout -q main
printf 'b2\n' > "$r/b.txt"; g commit -qam main-moves-b
g checkout -q feat; g merge -q main -m merge
out="$("$tool" "$ev/before.json" main --repo "$r")"; rc=$?
assert_rc "base moved on untouched path still reuses" 0 $rc

g checkout -q main
printf 'a3\n' > "$r/a.txt"; g commit -qam main-moves-a
g checkout -q feat; g merge -q main -m merge2 >/dev/null 2>&1
g checkout -q --theirs a.txt 2>/dev/null; g add -A; g commit -qm resolve >/dev/null 2>&1
out="$("$tool" "$ev/before.json" main --repo "$r")"; rc=$?
assert_rc "base moved on touched path recaptures" 1 $rc
assert_contains "reason" "$(jq -r .reason <<<"$out")" "moved"

out="$("$tool" "$TMPROOT/none.json" main --repo "$r")"; rc=$?
assert_rc "no before.json recaptures" 1 $rc

rm "$ev/home.png"
out="$("$tool" "$ev/before.json" main --repo "$r")"; rc=$?
assert_rc "missing evidence file recaptures" 1 $rc
assert_contains "missing file reason" "$(jq -r .reason <<<"$out")" "home.png"

printf '{"base_sha":"deadbeef","files":["x"]}\n' > "$ev/bad.json"
"$tool" "$ev/bad.json" main --repo "$r" >/dev/null; assert_rc "unknown sha recaptures" 1 $?

"$tool" >/dev/null 2>&1; assert_rc "no args" 2 $?
"$tool" x main --bogus >/dev/null 2>&1; assert_rc "bad flag" 2 $?
out="$("$tool" --help)"; assert_contains "help" "$out" "recapture"

finish
