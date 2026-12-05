#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
new_tmp

tool="$here/../check-bet.sh"

good() {
  cat <<'EOF'
# Bet: faster checkout

## Outcome

Metric: checkout completion rate
Target: up from 60% to 70%
By: end of quarter

## Opportunities

| Id | Opportunity | Parent | Evidence | Target |
|---|---|---|---|---|
| O-1 | I lose my cart when I switch devices | none | interview 3 | yes |

## Solutions

| Id | Solution | Opportunity |
|---|---|---|
| S-1 | Saved carts | O-1 |
| S-2 | Email the cart | O-1 |
| S-3 | Guest cart link | O-1 |

## Assumption tests

| Id | Solution | Assumption | Kind | Test | Pass when | Result |
|---|---|---|---|---|---|---|
| A-1 | S-1 | People sign in on both devices | desirability | survey 20 users | 12 or more say yes | pass |

## Bet

Bet: S-1 saved carts
Why: A-1 passed
Kill if: fewer than 5% of carts restore in two weeks

## Draft cards

- Save cart on sign-in: persist the cart per account

## Status

Mode: full
Confirmed by: the product owner
EOF
}

errs() { run "$1" | jq -r '.errors | join(";")'; }
run() { "$tool" "$1" 2>/dev/null; }

f="$TMPROOT/bet.md"; good > "$f"
out="$(run "$f")"; rc=$?
assert_rc "good bet passes" 0 $rc
assert_eq "good bet is ok" "true" "$(jq -r .ok <<<"$out")"
assert_eq "mode reported" "full" "$(jq -r .mode <<<"$out")"

good | grep -v '^| S-3 ' > "$f"; run "$f" >/dev/null; assert_rc "full mode with 2 solutions fails" 1 $?
assert_contains "names solutions" "$(errs "$f")" "solutions"
good | grep -v '^| S-[23] ' | sed 's/^Mode: full/Mode: quick-c/' > "$f"; run "$f" >/dev/null
assert_rc "quick mode needs one solution" 0 $?
good | sed 's/^Confirmed by: .*/Confirmed by: none/' > "$f"; run "$f" >/dev/null; assert_rc "unconfirmed fails" 1 $?
assert_contains "names confirmed" "$(errs "$f")" "confirmed"
good | sed 's/| 12 or more say yes |/|  |/' > "$f"; assert_contains "empty Pass when fails" "$(errs "$f")" "A-1 has no Pass when"
good | sed 's/^Kill if: .*/Kill if:/' > "$f"; assert_contains "empty kill line fails" "$(errs "$f")" "Kill if"
good | sed 's/^Mode: full/Mode: other/' > "$f"; assert_contains "bad mode fails" "$(errs "$f")" "mode:"
good | sed 's/^Metric: .*/Metric: {{metric}}/' > "$f"; assert_contains "placeholder fails" "$(errs "$f")" "placeholder"
good | grep -v '^## Draft cards' > "$f"; assert_contains "missing heading fails" "$(errs "$f")" "## Draft cards"
"$tool" "$TMPROOT/none.md" >/dev/null 2>&1; assert_rc "missing file is usage" 2 $?
"$tool" >/dev/null 2>&1; assert_rc "no args is usage" 2 $?
"$tool" "$here/../../assets/templates/bet.md" >/dev/null; assert_rc "template itself fails" 1 $?
finish
