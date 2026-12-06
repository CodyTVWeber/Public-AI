#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$here/../../../../repo/test-lib.sh"
. "$here/../md-fields.sh"
new_tmp

printf '%s\n' 'keep' '```' 'hidden' '```' 'after' > "$TMPROOT/prose.md"
assert_eq "fenced block drops" "$(printf '%s\n' keep '' '' '' after)" "$(md_prose "$TMPROOT/prose.md")"

printf '%s\n' 'Metric: checkout rate' 'Confirmed by: Ada' > "$TMPROOT/fields.md"
assert_eq "field value" "checkout rate" "$(md_line "$TMPROOT/fields.md" Metric)"
assert_eq "spaced label" "Ada" "$(md_line "$TMPROOT/fields.md" "Confirmed by")"
assert_eq "missing field" "" "$(md_line "$TMPROOT/fields.md" Missing)"

assert_eq "trimmed cell" "bug" "$(printf '%s\n' '| C-1 |  bug  | high |' | md_cell 3)"
assert_eq "empty cell" "" "$(printf '%s\n' '| C-1 |  | high |' | md_cell 3)"

finish
