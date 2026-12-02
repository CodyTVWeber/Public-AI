#!/usr/bin/env bash
set -euo pipefail
root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/out"
mkdir -p "$out"
plan="$root/docs/plans/2026/12/2026-12-01_verify-platter.md"
log="$out/verify.txt"
: >"$log"
fail=0

run_one() {
  local name="$1"
  shift
  if "$@" >>"$log" 2>&1; then
    echo "PASS $name" | tee -a "$log"
  else
    echo "FAIL $name" | tee -a "$log"
    fail=1
  fi
}

run_one define.test.sh bash "$root/skills/development/shared/success/scripts/tests/define.test.sh"
run_one check-pr-body.test.sh bash "$root/skills/development/build/verify-change/scripts/tests/check-pr-body.test.sh"
run_one diff-scope.test.sh bash "$root/skills/development/chains/plan-implement-review/scripts/tests/diff-scope.test.sh"
run_one test-checks.sh bash "$root/skills/development/build/implement/scripts/tests/test-checks.sh"
run_one check-pyramid.sh bash "$root/skills/development/build/verify-change/scripts/check-pyramid.sh" "$plan"
run_one check-evidence-dir.sh bash "$root/skills/development/build/verify-change/scripts/check-evidence-dir.sh" "$here" --allow-pending
exit "$fail"