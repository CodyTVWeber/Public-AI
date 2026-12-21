#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

tb="$here/time-box.sh"
log="$TMPROOT/run/overruns.md"

"$tb" end "$log" stepa wait >/dev/null; assert_rc "end without stamp" 0 $?
assert_contains "no stamp is Not verified" "$(cat "$log")" "stepa · Not verified · wait"

"$tb" start "$log" stepa >/dev/null; assert_rc "start" 0 $?
now="$(date +%s)"
echo $((now - 120)) > "$TMPROOT/run/.time-box/stepa"
"$tb" end "$log" stepa retry >/dev/null; assert_rc "end with stamp" 0 $?
assert_contains "stamp gives minutes" "$(tail -1 "$log")" "stepa · 2.0 · retry"

echo $((now - 3000)) > "$TMPROOT/run/.time-box/stepa"
"$tb" start "$log" stepa >/dev/null
"$tb" end "$log" stepa retry >/dev/null
assert_contains "restamp on resume" "$(tail -1 "$log")" "stepa · 0.0 · retry"

"$tb" end "$log" stepa slow --harness 604 >/dev/null; assert_rc "harness figure" 0 $?
assert_contains "harness minutes win" "$(tail -1 "$log")" "stepa · 10.1 · slow"

"$tb" end "$log" stepb none 2>/dev/null; assert_rc "cause none refused" 2 $?
"$tb" end "$log" stepb None 2>/dev/null; assert_rc "cause None refused" 2 $?
assert_not_contains "refused cause not logged" "$(cat "$log")" "stepb"
"$tb" end "$log" 2>/dev/null; assert_rc "missing args" 2 $?
"$tb" bogus 2>/dev/null; assert_rc "bad mode" 2 $?

finish
