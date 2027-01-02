#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../test-lib.sh"
new_tmp
cd "$TMPROOT"

guard="$here/../guard/adapters/claude/git-approval-guard.sh"

hook() { printf '%s' "$1" | "$guard"; }
field() { jq -r "$1"; }

repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b feature-x
git -C "$repo" config alias.ci commit
out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$repo\",\"tool_input\":{\"command\":\"git ci -m x\"}}")"
assert_eq "alias to commit allowed" allow "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"

out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$repo\",\"tool_input\":{\"command\":\"git push\"}}")"
assert_eq "hook event name" PreToolUse "$(field '.hookSpecificOutput.hookEventName' <<<"$out")"
assert_eq "feature push allowed" allow "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
assert_contains "allow reason text" "$(field '.hookSpecificOutput.permissionDecisionReason' <<<"$out")" "commit-and-ship"
mainr="$TMPROOT/onmain"
new_repo "$mainr"
git -C "$mainr" checkout -q -b main
out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$mainr\",\"tool_input\":{\"command\":\"git push\"}}")"
assert_eq "bare push on main asks" ask "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$mainr\",\"tool_input\":{\"command\":\"git push origin HEAD\"}}")"
assert_eq "HEAD push on main asks" ask "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook '{"tool_name":"Bash","tool_input":{"command":"gh pr merge 1"}}')"
assert_eq "forge merge asks" ask "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook '{"tool_name":"Edit","tool_input":{"command":"git push"}}')"
assert_eq "non-Bash tool ignored" "" "$out"
out="$(hook '{"tool_name":"Bash","tool_input":{"command":"ls"}}')"
assert_eq "benign command silent" "" "$out"
out="$(hook 'not json but git push here')"
assert_eq "unparseable input with git push asks" ask "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook '{"tool_name":"Bash","tool_input":{"command":"git push --no-verify"}}')"
assert_eq "deny maps to deny" deny "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook '')"; assert_rc "empty stdin ok" 0 $?
out="$("$guard" --bogus 2>&1)"; assert_rc "bad flag" 2 $?
out="$("$guard" --help)"; assert_rc "help" 0 $?

low="$TMPROOT/lowrisk"; mkdir -p "$low"; git -C "$low" init -q
printf 'risk: low\n' > "$low/.mr-size"
out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$low\",\"tool_input\":{\"command\":\"git push origin feature-x\"}}")"
assert_eq "low-risk cwd from hook JSON allows feature push" allow "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook "{\"tool_name\":\"Bash\",\"cwd\":\"$low\",\"tool_input\":{\"command\":\"git push origin main\"}}")"
assert_eq "low-risk cwd from hook JSON asks default push" ask "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
finish
