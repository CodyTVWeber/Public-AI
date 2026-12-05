#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../scripts/tests/lib.sh"
new_tmp

tool="$here/../check-triage.sh"
f="$TMPROOT/triage.md"

errors_of() { "$tool" "$f" 2>/dev/null | jq -r '.errors | join(";")'; }
edit() { write_good; sed -i.bak "$1" "$f"; rm "$f.bak"; }

write_good() {
  cat > "$f" <<'DOC'
# Triage: checkout errors

Source: monitor report for the checkout deploy

## Cards

| Id | Title | Class | Duplicate of | Impact | Urgency | Effort | Rank |
|---|---|---|---|---|---|---|---|
| C-1 | Payment step times out | bug | none | high | high | s | 1 |
| C-2 | Saved carts across devices | feature | none | medium | low | m | 2 |
| C-3 | Timeout on pay button | bug | C-1 | high | high | s | - |

## Status

Confirmed by: product owner
DOC
}

write_good
out="$("$tool" "$f")"; rc=$?
assert_rc "good triage passes" 0 $rc
assert_eq "counts cards" "3" "$(jq -r .cards <<<"$out")"

edit 's/| bug | none | high | high | s | 1 |/| defect | none | high | high | s | 1 |/'
assert_contains "bad class" "$(errors_of)" "class: C-1"
edit 's/| medium | low | m | 2 |/| medium | soon | xl | 2 |/'
assert_contains "bad urgency" "$(errors_of)" "level: C-2 impact"
assert_contains "bad effort" "$(errors_of)" "level: C-2 effort"
edit 's/| C-1 | high | high | s | - |/| C-1 | high | high | s | 3 |/'
assert_contains "ranked duplicate" "$(errors_of)" "rank: C-3 duplicates C-1"
edit 's/| m | 2 |/| m | 3 |/'
assert_contains "rank gap" "$(errors_of)" "rank: ranks are not 1..n"
edit 's/^| C-2 /| C-1 /'
assert_contains "repeated id" "$(errors_of)" "cards: repeated id C-1"
edit 's/^Confirmed by: .*/Confirmed by: none/'
assert_contains "nobody confirmed" "$(errors_of)" "confirmed:"
edit 's/^Source: .*/Source:/'
assert_contains "empty source" "$(errors_of)" "source:"
"$tool" "$here/../../assets/templates/triage.md" >/dev/null 2>&1; assert_rc "template fails" 1 $?

"$tool" >/dev/null 2>&1; assert_rc "no file is usage" 2 $?
"$tool" "$TMPROOT/missing.md" >/dev/null 2>&1; assert_rc "missing file is usage" 2 $?
finish
