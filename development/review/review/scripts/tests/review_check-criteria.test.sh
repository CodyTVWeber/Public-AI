#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../review_check-criteria.sh"
plan="$TMPROOT/plan.md"
findings="$TMPROOT/findings.md"
header='| Id | Criterion | Change | Source |
| --- | --- | --- | --- |'
sources='| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| reply | none |
| approval | none |'
rev_header='| Id | Result | Evidence |
| --- | --- | --- |'

check() { out="$("$tool" "$plan" "$findings" 2>&1)"; rc=$?; }

printf '# Plan\n\n## Criteria\n\n%s
%s
| AC-1 | maps each item | write-plan.md:80 | plan |
| AC-2 | review cites evidence | review.md:40 | plan |
' "$sources" "$header" >"$plan"

printf '# Review\n\n## Criteria\n\n%s
| AC-1 | met | write-plan.md:80 |
| AC-2 | met | review.md:40 |
' "$rev_header" >"$findings"
check
assert_rc "all met" 0 "$rc"
assert_eq "blocking 0" 0 "$(jq -r .blocking <<<"$out")"
assert_eq "missing none" '[]' "$(jq -c .missing <<<"$out")"

printf '# Review\n\n## Criteria\n\n%s
| AC-1 | met | "maps each item in the plan" |
| AC-2 | met | review.md:40 |
' "$rev_header" >"$findings"
check
assert_rc "quote evidence" 0 "$rc"
assert_eq "quote blocking 0" 0 "$(jq -r .blocking <<<"$out")"

printf '# Review\n\n## Criteria\n\n%s
| AC-1 | met | write-plan.md:80 |
' "$rev_header" >"$findings"
check
assert_rc "missing id" 1 "$rc"
assert_eq "missing AC-2" '["AC-2"]' "$(jq -c .missing <<<"$out")"

printf '# Review\n\n## Criteria\n\n%s
| AC-1 | unmet | write-plan.md:80 |
| AC-2 | met | review.md:40 |
' "$rev_header" >"$findings"
check
assert_rc "unmet id" 1 "$rc"
assert_eq "unmet AC-1" '["AC-1"]' "$(jq -c .unmet <<<"$out")"

printf '# Review\n\n## Criteria\n\n%s
| AC-1 | met | discussed in chat |
| AC-2 | met | review.md:40 |
' "$rev_header" >"$findings"
check
assert_rc "no evidence" 1 "$rc"
assert_eq "no-evidence AC-1" true "$(jq -e 'any(.violations[]; .rule == "no-evidence" and .detail == "AC-1")' <<<"$out")"

printf '# Review\n\nno table\n' >"$findings"
check
assert_rc "no findings table" 1 "$rc"
assert_eq "both missing" '["AC-1","AC-2"]' "$(jq -c .missing <<<"$out")"

printf '# Plan\n\n## Criteria\n\nNo criteria list: table skipped.\n' >"$plan"
printf '# Review\n' >"$findings"
check
assert_rc "skip plan" 0 "$rc"
assert_eq "skip blocking" 0 "$(jq -r .blocking <<<"$out")"

printf '# Plan\n\n- AC-1: needs a table\n' >"$plan"
printf '# Review\n' >"$findings"
check
assert_rc "plan missing heading" 1 "$rc"
assert_eq "plan violation passed through" true "$(jq -e 'any(.violations[]; .rule == "missing-heading")' <<<"$out")"

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 "$?"
"$tool" "$plan" >/dev/null 2>&1
assert_rc "one arg" 2 "$?"

finish
