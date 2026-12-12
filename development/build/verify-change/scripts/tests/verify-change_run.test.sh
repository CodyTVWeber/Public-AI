#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../verify-change_run.sh"
app="$here/fixtures/verify-change_app-repo"
plan="$app/docs/plans/2026/12/2026-12-10_client-math.md"
body="$app/pr-body.md"
scope="$app/scope.json"

field() { printf '%s' "$1" | jq -r "$2"; }
step_ok() { printf '%s' "$1" | jq -r --arg n "$2" '.steps[] | select(.name == $n) | .ok'; }
has_step() { printf '%s' "$1" | jq -e --arg n "$2" 'any(.steps[]; .name == $n)' >/dev/null; }

if ! skip_unless_cli npm npm; then
  report_skip
else
  out="$("$tool" --repo "$app" --plan "$plan" --body "$body" --scope "$scope" --number 1 --dry-run --base main)"
  rc=$?
  assert_rc "app dry-run rc" 0 $rc
  assert_eq "app dry-run ok" true "$(field "$out" .ok)"
  assert_eq "resolve step" true "$(step_ok "$out" resolve)"
  assert_eq "pyramid step" true "$(step_ok "$out" check-pyramid)"
  assert_eq "requirements step" true "$(step_ok "$out" check-requirements)"
  assert_eq "gate step" true "$(step_ok "$out" gate)"
  assert_eq "end_gate step" true "$(step_ok "$out" end_gate)"
  assert_eq "body step" true "$(step_ok "$out" check-pr-body)"
  has_step "$out" check-evidence-dir
  assert_rc "no evidence dir step" 1 $?
  has_step "$out" post-description
  assert_rc "dry-run skips post" 1 $?
  assert_contains "gate command" "$(field "$out" '.steps[] | select(.name == "gate") | .command')" "npm run verify"
  printf '%s\n' "$out" > "$TMPROOT/dry-run.json"
fi

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 $?
"$tool" --plan "$TMPROOT/missing.md" >/dev/null 2>&1
assert_rc "missing plan" 2 $?
"$tool" -h >/dev/null
assert_rc "help" 0 $?

badplan="$TMPROOT/2026-12-10_bad.md"
printf '# Plan\n\n- AC-1: x\n' > "$badplan"
out="$("$tool" --repo "$app" --plan "$badplan" --dry-run 2>/dev/null)"; rc=$?
assert_rc "pyramid fail rc" 1 $rc
assert_eq "pyramid fail ok" false "$(field "$out" .ok)"
assert_eq "pyramid fail named" false "$(step_ok "$out" check-pyramid)"

finish
