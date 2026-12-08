#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../repo/test-lib.sh"
new_tmp

verdict="$here/verdict-parse.sh"

printf 'text\nVERDICT: PASS -- all good\n' > "$TMPROOT/v1"
out="$("$verdict" "$TMPROOT/v1")"; rc=$?
assert_rc "pass exits 0" 0 $rc
assert_eq "pass json" PASS "$(printf '%s' "$out" | jq -r .verdict)"
assert_eq "pass line number" 2 "$(printf '%s' "$out" | jq -r .line)"
printf 'VERDICT: FAIL\n' | "$verdict" - > "$TMPROOT/v2.out"; rc=$?
assert_rc "fail exits 1" 1 $rc
printf 'no verdict here\n' | "$verdict" - > "$TMPROOT/v3.out"; rc=$?
assert_rc "none exits 2" 2 $rc
assert_eq "none json" NONE "$(jq -r .verdict "$TMPROOT/v3.out")"
printf 'Reply with VERDICT: PASS|FAIL\nVERDICT: PASS -- ok\n**VERDICT: FAIL** -- later\n' | "$verdict" - > "$TMPROOT/v4.out"; rc=$?
assert_rc "last verdict wins, markdown tolerated" 1 $rc
printf 'VERDICT: FAIL -- but PASS appears in the text\n' | "$verdict" - > "$TMPROOT/v5.out"
assert_eq "word after verdict ignored" FAIL "$(jq -r .verdict "$TMPROOT/v5.out")"
printf 'VERDICT: PASSING\n' | "$verdict" - > /dev/null; assert_rc "partial word not a verdict" 2 $?
"$verdict" "$TMPROOT/missing" 2>/dev/null; assert_rc "missing file exits 2" 2 $?
finish
