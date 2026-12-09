#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../write-plan_check-criteria.sh"
defaults="$(cd "$here/../../../../chains/plan-implement-review/scripts" && pwd)/plan-implement-review_defaults.sh"
plan="$TMPROOT/plan.md"
header='| Id | Criterion | Change |
| --- | --- | --- |'

check() { out="$("$tool" "$plan" 2>&1)"; rc=$?; }
expect_rule() { has_rule "$2" && ok || bad "$1" "no $2 in: $out"; }
has_rule() { jq -e --arg r "$1" 'any(.violations[]; .rule == $r)' <<<"$out" >/dev/null; }

write_plan() {
  printf '# Plan\n\n%s\n\n## Criteria\n\n%s\n' "$1" "$2" >"$plan"
}

write_plan '- AC-1: maps each item
- AC-2: review cites evidence' "$header
| AC-1 | maps each item | write-plan §1d |
| AC-2 | review cites evidence | review_check-criteria.sh |"
check
assert_rc "good plan" 0 "$rc"
assert_eq "count 2" 2 "$(jq -r .count <<<"$out")"
assert_eq "large false" false "$(jq -r .large <<<"$out")"
assert_eq "max default" "$("$defaults" --max-rounds)" "$(jq -r .max_rounds <<<"$out")"
assert_eq "no violations" '[]' "$(jq -c .violations <<<"$out")"

write_plan '' "No criteria list: table skipped."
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

write_plan '- AC-1: x' "| Name | Note |
| --- | --- |
| AC-1 | x |"
check
expect_rule "bad header" bad-header

write_plan '- AC-1: x
- AC-2: y' "$header
| AC-1 | maps the table | write-plan_check-criteria.sh |"
check
expect_rule "AC-2 uncovered" uncovered-criterion

write_plan '- AC-1: x' "$header
| AC-1 |  | write-plan_check-criteria.sh |"
check
expect_rule "empty cell" empty-cell

write_plan '- AC-1: x' "$header
| AC-1 | TBD | write-plan_check-criteria.sh |"
check
expect_rule "placeholder" placeholder

write_plan '- AC-1: x' "$header
| AC-1 | maps the table | write-plan_check-criteria.sh |
| AC-1 | duplicate row | review.md |"
check
expect_rule "duplicate id" duplicate-id

large="$("$defaults" --large-at)"
below=$((large - 1))
rows=""
i=1
while [ "$i" -le "$below" ]; do
  rows="$rows
| C-$i | item $i | slice $i |"
  i=$((i + 1))
done
write_plan '' "$header$rows"
check
assert_rc "below large" 0 "$rc"
assert_eq "below count" "$below" "$(jq -r .count <<<"$out")"
assert_eq "below large flag" false "$(jq -r .large <<<"$out")"
assert_eq "below max" "$("$defaults" --max-rounds --count "$below")" "$(jq -r .max_rounds <<<"$out")"

rows="$rows
| C-$large | item $large | slice $large |"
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
