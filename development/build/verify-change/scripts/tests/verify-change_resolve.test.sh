#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../verify-change_resolve.sh"

field() { printf '%s' "$1" | jq -r "$2"; }

out="$("$tool" --repo "$TMPROOT/missing-dir" 2>/dev/null)"; rc=$?
assert_rc "missing dir" 2 $rc

empty="$TMPROOT/empty"
mkdir -p "$empty"
out="$("$tool" --repo "$empty")"; rc=$?
assert_rc "no file rc" 0 $rc
assert_eq "default gate" "repo/run-all.sh --changed {base}" "$(field "$out" .gate)"
assert_eq "default end_gate empty" "" "$(field "$out" .end_gate)"
assert_eq "default ci" auto "$(field "$out" .ci)"
assert_eq "default quality" ci-log "$(field "$out" .quality_gate)"
assert_eq "default source" default "$(field "$out" .source)"
assert_contains "default policy path" "$(field "$out" .merge_policy)" "docs/rules/ai-merge-policy.md"

app="$here/fixtures/verify-change_app-repo"
out="$("$tool" --repo "$app")"; rc=$?
assert_rc "app repo rc" 0 $rc
assert_eq "app gate" "npm run verify" "$(field "$out" .gate)"
assert_eq "app end_gate" "npm run regression" "$(field "$out" .end_gate)"
assert_eq "app ci" local "$(field "$out" .ci)"
assert_eq "app quality" local-gate "$(field "$out" .quality_gate)"
assert_eq "app source" ".ai/verify.json" "$(field "$out" .source)"
assert_contains "app policy" "$(field "$out" .merge_policy)" "docs/rules/risk-tiers.md"

partial="$TMPROOT/partial"
mkdir -p "$partial/.ai"
printf '%s\n' '{"gate":"scripts/run-verify.sh"}' > "$partial/.ai/verify.json"
out="$("$tool" --repo "$partial")"
assert_eq "partial gate" "scripts/run-verify.sh" "$(field "$out" .gate)"
assert_eq "partial ci default" auto "$(field "$out" .ci)"
assert_eq "partial end empty" "" "$(field "$out" .end_gate)"

bad="$TMPROOT/bad"
mkdir -p "$bad/.ai"
printf '%s\n' '{"ci":"sometimes"}' > "$bad/.ai/verify.json"
out="$("$tool" --repo "$bad" 2>/dev/null)"; rc=$?
assert_rc "bad ci" 1 $rc

printf '%s\n' '[]' > "$bad/.ai/verify.json"
out="$("$tool" --repo "$bad" 2>/dev/null)"; rc=$?
assert_rc "array json" 1 $rc

disp="$TMPROOT/disp"
mkdir -p "$disp/.ai"
printf '%s\n' '{"ci":"dispatch","ci_workflow":"verify"}' > "$disp/.ai/verify.json"
out="$("$tool" --repo "$disp")"
assert_eq "dispatch quality" dispatch "$(field "$out" .quality_gate)"
assert_eq "dispatch workflow" verify "$(field "$out" .ci_workflow)"

"$tool" -h >/dev/null
assert_rc "help" 0 $?
"$tool" --bogus >/dev/null 2>&1
assert_rc "bad flag" 2 $?

finish
