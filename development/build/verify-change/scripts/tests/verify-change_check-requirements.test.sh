#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../verify-change_check-requirements.sh"
plan="$TMPROOT/plan.md"
side="$TMPROOT/plan.requirements.json"
sources='| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| reply | none |
| approval | none |'
header='| Id | Criterion | Change | Source |
| --- | --- | --- | --- |'

check() { out="$("$tool" "$plan" "$@" 2>&1)"; rc=$?; }
expect_rule() { has_rule "$2" && ok || bad "$1" "no $2 in: $out"; }
has_rule() { jq -e --arg r "$1" 'any(.violations[]; .rule == $r)' <<<"$out" >/dev/null; }
id_line() { grep -n -F "$2" "$1" | head -1 | cut -d: -f1; }
ref() { printf '%s:%s' "$1" "$(id_line "$1" "$2")"; }

one_plan() {
  write_plan '- C-1: sidecar next to plan' '| C-1 | sidecar next to plan | checker | task |'
}

write_plan() {
  printf '# Plan\n\n%s\n\n## Criteria\n\n%s\n\n%s\n%s\n' "$1" "$sources" "$header" "$2" >"$plan"
}

pass_sh() {
  printf '#!/bin/sh\nexit 0\n# %s\n' "$1" >"$2"
}

fail_sh() {
  printf '#!/bin/sh\nexit 1\n# %s\n' "$1" >"$2"
}

write_side() { printf '%s\n' "$1" >"$side"; }

one_req() {
  local id="$1" testref="${2:-}"
  jq -n --arg id "$id" --arg text "$id sidecar next to plan" \
    --arg source "$(ref "$plan" "$id")" --arg test "$testref" \
    '{requirements:[{id:$id,text:$text,source:$source,test:$test}]}'
}

printf '# Plan\n\nplain work\n' >"$plan"
check
assert_rc "no list" 0 "$rc"
assert_eq "skip" true "$(jq -r .skip <<<"$out")"

printf '# Plan\n\n## Criteria\n\nNo criteria list: table skipped.\n' >"$plan"
check
assert_rc "skip line" 0 "$rc"

one_plan
check
assert_rc "C-1 sidecar required" 1 "$rc"
expect_rule "C-1 sidecar required" missing-sidecar

one_plan
write_side "$(one_req C-1)"
check --pending
assert_rc "pending empty test" 0 "$rc"
assert_eq "pending status" pending "$(jq -r '.requirements[0].status' <<<"$out")"

one_plan
write_side "$(one_req C-1)"
check
assert_rc "C-2 empty test" 1 "$rc"
expect_rule "C-2 empty test" pending-test

one_plan
pass_sh C-1 "$TMPROOT/ok.sh"
write_side "$(one_req C-1 "$(ref "$TMPROOT/ok.sh" C-1)")"
check
assert_rc "C-2 id in test" 0 "$rc"
assert_eq "mapped" mapped "$(jq -r '.requirements[0].status' <<<"$out")"

one_plan
printf '#!/bin/sh\nexit 0\n# other\n' >"$TMPROOT/noid.sh"
write_side "$(one_req C-1 "$(ref "$TMPROOT/noid.sh" other)")"
check
assert_rc "C-2 id missing" 1 "$rc"
expect_rule "C-2 id missing" id-not-in-test

one_plan
write_side '{"nope":true}'
check
assert_rc "bad schema" 1 "$rc"
expect_rule "bad schema" bad-schema

one_plan
pass_sh C-1 "$TMPROOT/ok.sh"
write_side "$(one_req C-1 "$(ref "$TMPROOT/ok.sh" C-1)")"
check --run
assert_rc "C-3 per-id pass" 0 "$rc"
assert_eq "C-3 status pass" pass "$(jq -r '.requirements[0].status' <<<"$out")"
assert_contains "C-3 source line" "$(jq -r '.requirements[0].source' <<<"$out")" ":"
assert_contains "C-3 test line" "$(jq -r '.requirements[0].test' <<<"$out")" ":"

one_plan
fail_sh C-1 "$TMPROOT/bad.sh"
write_side "$(one_req C-1 "$(ref "$TMPROOT/bad.sh" C-1)")"
check --run
assert_rc "C-4 fail stays fail" 1 "$rc"
assert_eq "C-4 status fail" fail "$(jq -r '.requirements[0].status' <<<"$out")"

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 $?
"$tool" "$TMPROOT/missing.md" >/dev/null 2>&1
assert_rc "missing file" 3 $?
"$tool" -h >/dev/null
assert_rc "help" 0 $?

finish
