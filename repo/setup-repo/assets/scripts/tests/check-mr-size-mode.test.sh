#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../test-lib.sh"
new_tmp

check="$here/../check-mr-size.sh"
gate="$here/../pre-push-gate.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
printf 'base\n' > "$repo/base.txt"
git -C "$repo" add -- base.txt
git -C "$repo" commit -q -m base
git -C "$repo" checkout -q -b feature
mkdir -p "$repo/src"
seq 1 1300 > "$repo/src/app.ts"
git -C "$repo" add -- src/app.ts
git -C "$repo" commit -q -m app

run() {
  (cd "$repo" && unset MR_SIZE_SOFT MR_SIZE_HARD MR_SIZE_SUPPORT_SOFT MR_SIZE_SUPPORT_HARD \
    MR_SIZE_DOCS_SOFT MR_SIZE_DOCS_HARD && MR_BASE=main "$@")
}

write_mode() {
  printf '%s\n' "$@" > "$repo/.mr-size"
}

out="$(run "$check")"; rc=$?
assert_rc "absent config blocks over 1200" 1 $rc
assert_contains "absent config blocks the app bucket" "$out" "BLOCKED app:"
mode="$(run "$check" --print-mode)"
assert_eq "absent print-mode" "repo_type=standard risk_tolerance=low hard_block=on" "$mode"
out="$(run "$gate")"; rc=$?
assert_rc "absent config pre-push blocks" 1 $rc

write_mode "repo_type: standard"
out="$(run "$check")"; rc=$?
assert_rc "standard blocks over 1200" 1 $rc
assert_contains "standard names the block" "$out" "BLOCKED app:"
mode="$(run "$check" --print-mode)"
assert_eq "standard print-mode" "repo_type=standard risk_tolerance=low hard_block=on" "$mode"
out="$(run "$gate")"; rc=$?
assert_rc "standard pre-push blocks" 1 $rc

write_mode "repo_type: documentation"
out="$(run "$check")"; rc=$?
assert_rc "documentation over the hard limit exits 0" 0 $rc
assert_contains "documentation disables the hard block" "$out" "documentation repo (.mr-size): branch-size hard block disabled"
assert_not_contains "documentation does not emit BLOCKED" "$out" "BLOCKED"
mode="$(run "$check" --print-mode)"
assert_eq "documentation print-mode" "repo_type=documentation risk_tolerance=low hard_block=off" "$mode"
out="$(run "$gate")"; rc=$?
assert_rc "documentation pre-push passes" 0 $rc

write_mode "repo_type: risk-based" "risk_tolerance: medium"
out="$(run "$check")"; rc=$?
assert_rc "risk-based over the hard limit exits 0" 0 $rc
assert_contains "risk-based ignores the line block" "$out" "risk-based repo (.mr-size): line count does not override risk-based slicing"
assert_not_contains "risk-based does not emit BLOCKED" "$out" "BLOCKED"
mode="$(run "$check" --print-mode)"
assert_eq "risk-based print-mode" "repo_type=risk-based risk_tolerance=medium hard_block=off" "$mode"
out="$(run "$gate")"; rc=$?
assert_rc "risk-based pre-push passes" 0 $rc

write_mode "repoType: documentation" "riskTolerance: high"
mode="$(run "$check" --print-mode)"
assert_eq "camelCase aliases" "repo_type=documentation risk_tolerance=high hard_block=off" "$mode"

write_mode "slicing_strategy: risk-based"
mode="$(run "$check" --print-mode)"
assert_eq "slicing_strategy alias" "repo_type=risk-based risk_tolerance=low hard_block=off" "$mode"

write_mode "# comment" "" "repo_type: documentation"
mode="$(run "$check" --print-mode)"
assert_eq "comment and blank ignored" "repo_type=documentation risk_tolerance=low hard_block=off" "$mode"

write_mode "repo_type: giant"
out="$(run "$check" 2>&1)"; rc=$?
assert_rc "unknown repo_type stays standard and blocks" 1 $rc
assert_contains "unknown repo_type warning" "$out" "unknown repo_type"
assert_contains "unknown repo_type still blocks" "$out" "BLOCKED app:"

write_mode "risk: none"
out="$(run "$check")"; rc=$?
assert_rc "risk none stays advisory without repo_type" 0 $rc
assert_contains "risk none advisory" "$out" "low-risk repo (.mr-size): size is advisory"

write_mode "risk: low" "repo_type: standard"
out="$(run "$check")"; rc=$?
assert_rc "standard plus low stays advisory" 0 $rc
assert_contains "standard plus low advisory" "$out" "low-risk repo (.mr-size): size is advisory"
out="$(run "$gate")"; rc=$?
assert_rc "standard low-risk pre-push passes" 0 $rc

write_mode "risk: none" "repo_type: documentation"
out="$(run "$check")"; rc=$?
assert_rc "documentation wins over risk none" 0 $rc
assert_contains "documentation note when both are set" "$out" "branch-size hard block disabled"

help="$("$check" --help)"
assert_contains "help names repo_type" "$help" "repo_type"
ghelp="$("$gate" --help)"
assert_contains "gate help names documentation" "$ghelp" "documentation"
assert_contains "gate help names risk-based" "$ghelp" "risk-based"

finish
