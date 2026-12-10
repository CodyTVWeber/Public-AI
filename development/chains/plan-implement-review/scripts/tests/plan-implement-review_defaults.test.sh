#!/usr/bin/env bash
set -uo pipefail
S="$(cd "$(dirname "$0")/.." && pwd)/plan-implement-review_defaults.sh"
pass=0
fail=0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/eq.sh"

out="$("$S")"
eq "json max_rounds" "$(jq -r .max_rounds <<<"$out")" 3
eq "json max_rounds_large" "$(jq -r .max_rounds_large <<<"$out")" 5
eq "json criteria_large" "$(jq -r .criteria_large <<<"$out")" 7
eq "json max_verify_rounds" "$(jq -r .max_verify_rounds <<<"$out")" 3
eq "json large default" "$(jq -r .large <<<"$out")" false
eq "json count default" "$(jq -c .count <<<"$out")" null

eq "--max-rounds" "$("$S" --max-rounds)" 3
eq "--max-rounds --count 0" "$("$S" --max-rounds --count 0)" 3
eq "--max-rounds --count 1" "$("$S" --max-rounds --count 1)" 3
eq "--max-rounds --count 6" "$("$S" --max-rounds --count 6)" 3
eq "--max-rounds --count 7" "$("$S" --max-rounds --count 7)" 5
eq "--max-rounds --count 8" "$("$S" --max-rounds --count 8)" 5
eq "--large-at" "$("$S" --large-at)" 7
eq "--verify-rounds" "$("$S" --verify-rounds)" 3

out="$("$S" --count 6)"
eq "json count 6" "$(jq -r .count <<<"$out")" 6
eq "json large 6" "$(jq -r .large <<<"$out")" false
eq "json max 6" "$(jq -r .max_rounds <<<"$out")" 3
out="$("$S" --count 7)"
eq "json count 7" "$(jq -r .count <<<"$out")" 7
eq "json large 7" "$(jq -r .large <<<"$out")" true
eq "json max 7" "$(jq -r .max_rounds <<<"$out")" 5

"$S" --count >/dev/null 2>&1
eq "count missing rc" "$?" 2
"$S" --count abc >/dev/null 2>&1
eq "count nan rc" "$?" 2
"$S" --max-rounds --large-at >/dev/null 2>&1
eq "two modes rc" "$?" 2
"$S" --nope >/dev/null 2>&1
eq "unknown flag rc" "$?" 2

eq "system bash 3.2 --max-rounds --count 7" "$(/bin/bash "$S" --max-rounds --count 7 2>&1)" 5
eq "system bash 3.2 json count" "$(/bin/bash "$S" --count 7 2>&1 | jq -r .count)" 7
/bin/bash "$S" --large-at --verify-rounds >/dev/null 2>&1
eq "system bash 3.2 two flags rc" "$?" 2

echo "plan-implement-review_defaults.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
