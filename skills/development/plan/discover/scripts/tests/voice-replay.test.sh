#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
new_tmp

tool="$here/../voice-replay.sh"
sample="$here/../../assets/sample-session.json"
f="$TMPROOT/session.json"

rules_of() { "$tool" "$1" 2>/dev/null | jq -r '[.violations[] | "\(.turn):\(.rule)"] | join(",")'; }
edit() { jq "$1" "$sample" > "$f"; }

out="$("$tool" "$sample")"; rc=$?
assert_rc "sample session passes" 0 $rc
assert_eq "sample counts its turns" "16" "$(jq -r .turns <<<"$out")"

edit '.turns[0].text = "So tell me, in your own words, what should change for people and how would you measure it?"'
"$tool" "$f" >/dev/null 2>&1; assert_rc "long turn fails" 1 $?
assert_eq "long turn named" "1:long-turn" "$(rules_of "$f")"
"$tool" "$f" --max-words 30 >/dev/null 2>&1; assert_rc "max-words raises the cap" 0 $?

edit '.turns[2].asks = ["who", "pain"]'
assert_eq "two asks fail" "3:multi-ask" "$(rules_of "$f")"
edit '.turns[2].text = "Who struggles? What goes wrong?"'
assert_eq "two question marks fail" "3:multi-ask" "$(rules_of "$f")"

edit '.turns[4].asks = ["pain"]'
assert_eq "re-asked slot fails" "5:re-ask" "$(rules_of "$f")"
edit '.turns[8].asks = ["budget"]'
assert_eq "unknown slot fails" "9:bad-slot" "$(rules_of "$f")"

printf 'not json\n' > "$f"; "$tool" "$f" >/dev/null 2>&1; assert_rc "bad json is usage" 2 $?
"$tool" >/dev/null 2>&1; assert_rc "no file is usage" 2 $?
"$tool" "$sample" --max-words x >/dev/null 2>&1; assert_rc "bad max-words is usage" 2 $?
finish
