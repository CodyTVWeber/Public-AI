#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../write-plan_check-criteria.sh"
defaults="$(cd "$here/../../../../chains/plan-implement-review/scripts" && pwd)/plan-implement-review_defaults.sh"
plan="$TMPROOT/plan.md"
fixtures="$here/fixtures"
header='| Id | Criterion | Change | Source |
| --- | --- | --- | --- |'
sources='| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| reply | none |
| approval | none |'

check() { out="$("$tool" "$plan" 2>&1)"; rc=$?; }
expect_rule() { has_rule "$2" && ok || bad "$1" "no $2 in: $out"; }
expect_detail() {
  jq -e --arg r "$1" --arg d "$2" 'any(.violations[]; .rule == $r and .detail == $d)' <<<"$out" >/dev/null
}
has_rule() { jq -e --arg r "$1" 'any(.violations[]; .rule == $r)' <<<"$out" >/dev/null; }

write_plan() {
  printf '# Plan\n\n%s\n\n## Criteria\n\n%s\n\n%s\n' "$1" "$sources" "$2" >"$plan"
}

write_plan '- AC-1: maps each item
- AC-2: review cites evidence' "$header
| AC-1 | maps each item | write-plan §1d | plan |
| AC-2 | review cites evidence | review_check-criteria.sh | plan |"
check
assert_rc "good plan" 0 "$rc"
assert_eq "count 2" 2 "$(jq -r .count <<<"$out")"
assert_eq "large false" false "$(jq -r .large <<<"$out")"
assert_eq "max default" "$("$defaults" --max-rounds)" "$(jq -r .max_rounds <<<"$out")"
assert_eq "no violations" '[]' "$(jq -c .violations <<<"$out")"

printf '# Plan\n\n## Criteria\n\nNo criteria list: table skipped.\n' >"$plan"
check
assert_rc "skip line" 0 "$rc"
assert_eq "skip count 0" 0 "$(jq -r .count <<<"$out")"
assert_eq "skip flag" true "$(jq -r .skip <<<"$out")"

printf '# Plan\n\nplain work\n' >"$plan"
check
assert_rc "no list" 0 "$rc"
assert_eq "no list count" 0 "$(jq -r .count <<<"$out")"

printf '# Plan\n\n- AC-1: gallery lists templates\n' >"$plan"
check
assert_rc "missing heading" 1 "$rc"
expect_rule "missing heading" missing-heading

write_plan '- AC-1: x' "See the table later."
check
expect_rule "no table" no-table

write_plan '- AC-1: x' "| Id | Criterion | Change |
| --- | --- | --- |
| AC-1 | x | slice |"
check
expect_rule "bad header" bad-header

write_plan '- AC-1: x
- AC-2: y' "$header
| AC-1 | maps the table | write-plan_check-criteria.sh | plan |"
check
expect_rule "AC-2 uncovered" uncovered-criterion

write_plan '- AC-1: x' "$header
| AC-1 |  | write-plan_check-criteria.sh | plan |"
check
expect_rule "empty cell" empty-cell

write_plan '- AC-1: x' "$header
| AC-1 | TBD | write-plan_check-criteria.sh | plan |"
check
expect_rule "placeholder" placeholder

write_plan '- AC-1: x' "$header
| AC-1 | maps the table |  | plan |"
check
assert_rc "unmapped blocks" 1 "$rc"
expect_rule "unmapped change" unmapped

write_plan '- AC-1: x' "$header
| AC-1 | maps the table | write-plan_check-criteria.sh |  |"
check
assert_rc "source citation required" 1 "$rc"
expect_rule "no source" no-source

write_plan '- AC-1: x' "$header
| AC-1 | maps the table | write-plan_check-criteria.sh | plan |
| AC-1 | duplicate row | review.md | plan |"
check
expect_rule "duplicate id" duplicate-id

printf '# Plan\n\n## Criteria\n\n%s\n\n%s
| AC-1 | maps the table | write-plan_check-criteria.sh | plan |
' '| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| approval | none |' "$header" >"$plan"
check
assert_rc "missing reply type" 1 "$rc"
expect_rule "missing reply type" missing-source-type
expect_detail missing-source-type reply && ok || bad "reply type detail" "$out"

cp "$fixtures/write-plan_reply-email-rfp.md" "$TMPROOT/rfp.md"
cp "$fixtures/write-plan_reply-email-reply.md" "$TMPROOT/reply.md"
reply_sources='| Type | Location |
| --- | --- |
| spec | none |
| rfp | rfp.md |
| message | none |
| reply | reply.md |
| approval | none |'
printf '# Plan\n\n## Criteria\n\n%s\n\n%s
| C-10 | staging acceptance per chunk | slice-staging | rfp.md |
' "$reply_sources" "$header" >"$plan"
check
assert_rc "reply-email ids uncovered" 1 "$rc"
expect_rule "reply-email criterion caught" uncovered-criterion
expect_detail uncovered-criterion C-1 && ok || bad "caught C-1" "$out"
expect_detail uncovered-criterion C-2 && ok || bad "caught C-2" "$out"
expect_detail uncovered-criterion C-3 && ok || bad "caught C-3" "$out"

printf '# Plan\n\n## Criteria\n\n%s\n\n%s
| C-1 | production deploy per chunk after staging validation | slice-deploy | reply.md |
| C-2 | payment after production verification | slice-pay | reply.md |
| C-3 | warranty starts at production commissioning | slice-warranty | reply.md |
| C-10 | staging acceptance per chunk | slice-staging | rfp.md |
' "$reply_sources" "$header" >"$plan"
check
assert_rc "reply-email mapped" 0 "$rc"
assert_eq "reply-email count" 4 "$(jq -r .count <<<"$out")"

large="$("$defaults" --large-at)"
below=$((large - 1))
rows=""
i=1
while [ "$i" -le "$below" ]; do
  rows="$rows
| C-$i | item $i | slice $i | plan |"
  i=$((i + 1))
done
write_plan '' "$header$rows"
check
assert_rc "below large" 0 "$rc"
assert_eq "below count" "$below" "$(jq -r .count <<<"$out")"
assert_eq "below large flag" false "$(jq -r .large <<<"$out")"
assert_eq "below max" "$("$defaults" --max-rounds --count "$below")" "$(jq -r .max_rounds <<<"$out")"

rows="$rows
| C-$large | item $large | slice $large | plan |"
write_plan '' "$header$rows"
check
assert_rc "at large" 0 "$rc"
assert_eq "at count" "$large" "$(jq -r .count <<<"$out")"
assert_eq "at large flag" true "$(jq -r .large <<<"$out")"
assert_eq "at max" "$("$defaults" --max-rounds --count "$large")" "$(jq -r .max_rounds <<<"$out")"

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 "$?"
"$tool" "$TMPROOT/missing.md" >/dev/null 2>&1
assert_rc "missing file" 3 "$?"

finish
