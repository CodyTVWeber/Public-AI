#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"

playbook="$here/../../align.md"
body="$(cat "$playbook")"
line_of() { grep -n "$1" "$playbook" | head -n 1 | cut -d: -f1; }
before() { [ -n "$1" ] && [ -n "$2" ] && [ "$1" -lt "$2" ]; }

assert_contains "hears the work first" "$body" "**Hear the work.**"
assert_contains "ends the turn after asking" "$body" "End the turn"
assert_contains "human names the work" "$body" "Human names the work"
assert_contains "writes after they answer" "$body" "**Write after they answer.**"
assert_contains "cloud host stops" "$body" "Host cannot wait"

hear="$(line_of 'Hear the work')"
confirm="$(line_of 'Confirm the work')"
docs="$(line_of 'Find related docs')"
write="$(line_of 'Write after they answer')"
before "$hear" "$confirm"
assert_rc "hear before confirm" 0 $?
before "$confirm" "$docs"
assert_rc "confirm before docs" 0 $?
before "$docs" "$write"
assert_rc "docs before write" 0 $?

finish
