#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"

playbook="$here/../../align.md"
body="$(cat "$playbook")"
line_of() { grep -nF -- "$1" "$playbook" | head -n 1 | cut -d: -f1; }
before() { [ -n "$1" ] && [ -n "$2" ] && [ "$1" -lt "$2" ]; }

assert_contains "intake first" "$body" "**Intake.**"
assert_contains "ballpark" "$body" "ballpark"
assert_contains "process-recording" "$body" "process-recording"
assert_contains "architecture delta in outputs" "$body" "architecture.md"
assert_contains "ends the turn after asking" "$body" "End the turn"
assert_contains "human names the work" "$body" "Human names the work"
assert_contains "writes after they answer" "$body" "**Write after they answer.**"
assert_contains "bug writeup" "$body" "bug.md"
assert_contains "cloud host stops" "$body" "Host cannot wait"
assert_contains "cloud kickoff" "$body" "Single-agent cloud"
assert_contains "write before vendor reads" "$body" "before opening a linked skill, vendor doc, or install package"
assert_contains "hit file only" "$body" "Read each hit file only"
assert_contains "chase answers first" "$body" "Chase answers first"
assert_contains "bug asks nothing" "$body" "ask the human nothing"
assert_contains "never fetch for human" "$body" "never fetch answers for the human"
assert_not_contains "no work-with-human-first" "$body" "Work with the human first"
assert_not_contains "no four-question cap" "$body" "≤ 4 questions"

intake="$(line_of '**Intake.**')"
confirm="$(line_of 'Confirm the work')"
docs="$(line_of 'Find related docs')"
write="$(line_of 'Write after they answer')"
before "$intake" "$confirm"
assert_rc "intake before confirm" 0 $?
before "$confirm" "$docs"
assert_rc "confirm before docs" 0 $?
early="$(line_of 'before opening a linked skill')"
before "$early" "$docs"
assert_rc "scratch doc before related reads" 0 $?
before "$docs" "$write"
assert_rc "docs before write" 0 $?

finish