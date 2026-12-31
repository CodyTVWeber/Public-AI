#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../check-bug-writeup.sh"
f="$TMPROOT/bug.md"

rules_of() { "$tool" "$@" 2>/dev/null | jq -r '[.violations[].rule] | join(",")'; }

write_ready() {
  cat > "$f" <<'DOC'
# Bug: save drops the row

Date: 2026-12-05

## Source

- source: bug-form
- source_id: abc
- kind: bug
- greenfield: no

## Issue description

Save on the gallery drops the chosen row.

## Steps to reproduce

1. Open gallery
2. Choose a row
3. Click Save

## Expected outcome

The row stays selected.

## Actual outcome

The row disappears.

## Impact of the issue

A member cannot keep a chosen template.

## Root-cause hypotheses

### H1: client drops the id

- Fix: keep the id in the form payload

## What to monitor

UI: chosen row still selected after Save. Logs: save handler errors.

## Evidence

| Kind | Ref |
| --- | --- |
| script | docs/align/save-drops/repro.sh |
| screenshot | https://example.com/ticket/attach/save.png |

## Recreate

possible

## Gaps

none
DOC
}

write_ready
out="$("$tool" "$f")"; rc=$?
assert_rc "headings pass" 0 $rc
assert_eq "no violations" "[]" "$(jq -c .violations <<<"$out")"

out="$("$tool" "$f" --ready)"; rc=$?
assert_rc "ready pass" 0 $rc

sed -i.bak '/^## Impact of the issue/d' "$f"; rm "$f.bak"
assert_contains "missing heading" "$(rules_of "$f")" "missing-heading"

write_ready
sed -i.bak 's/^possible/needs-context/' "$f"; rm "$f.bak"
assert_contains "not ready" "$(rules_of "$f" --ready)" "ready-recreate"

write_ready
sed -i.bak '/^The row stays selected/d' "$f"; rm "$f.bak"
assert_contains "empty expected" "$(rules_of "$f" --ready)" "empty-section"

write_ready
sed -i.bak '/example.com/d; /repro.sh/d' "$f"; rm "$f.bak"
assert_contains "no evidence ref" "$(rules_of "$f" --ready)" "evidence"

write_ready
sed -i.bak '/Fix:/d' "$f"; rm "$f.bak"
assert_contains "no fix" "$(rules_of "$f" --ready)" "hypothesis-fix"

write_ready
sed -i.bak 's/^possible/maybe/' "$f"; rm "$f.bak"
assert_contains "bad recreate" "$(rules_of "$f")" "recreate"

write_ready
sed -i.bak 's/^none/open: need stack/' "$f"; rm "$f.bak"
assert_contains "gaps block ready" "$(rules_of "$f" --ready)" "gaps"

write_ready
awk '
  /^## Impact of the issue$/ { print "## Root-cause hypotheses"; next }
  /^## Root-cause hypotheses$/ { print "## Impact of the issue"; next }
  { print }
' "$f" > "$f.out" && mv "$f.out" "$f"
assert_contains "heading order" "$(rules_of "$f")" "missing-heading"

"$tool" >/dev/null 2>&1
assert_rc "no file" 2 $?
"$tool" -h >/dev/null 2>&1
assert_rc "help" 0 $?

finish
