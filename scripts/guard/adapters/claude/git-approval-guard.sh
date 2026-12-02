#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: git-approval-guard.sh [-h|--help]

Claude adapter for ../../git-approval-guard.sh (PreToolUse, matcher Bash). Reads hook JSON on stdin
(.tool_name, .tool_input.command, .cwd), runs the core, and maps its verdict to
hookSpecificOutput.permissionDecision (ask, deny, allow) with permissionDecisionReason.
No verdict, a non-Bash tool, or empty input -> no output. Unreadable JSON -> the raw text is
analysed as a partly parsed command.
Exit: 0 always (2 for a usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../git-approval-guard.sh"
input="$(cat)"

emit() {
  if command -v jq >/dev/null 2>&1; then
    jq -nc --arg d "$1" --arg r "$2" \
      '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:$d,permissionDecisionReason:$r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"%s","permissionDecisionReason":"%s"}}\n' "$1" "$2"
  fi
}

flags=()
command_text="$input"
if command -v jq >/dev/null 2>&1 && jq -e 'type == "object"' <<<"$input" >/dev/null 2>&1; then
  [ "$(jq -r '.tool_name // "Bash"' <<<"$input")" = Bash ] || exit 0
  command_text="$(jq -r '.tool_input.command // ""' <<<"$input")"
  cwd="$(jq -r '.cwd // empty' <<<"$input")"
  [ -z "$cwd" ] || flags+=(--cwd "$cwd")
else
  flags+=(--unparsed)
fi

verdict="$("$core" "${flags[@]+"${flags[@]}"}" --command "$command_text" 2>/dev/null)"
[ -n "$verdict" ] || exit 0
emit "${verdict%%$'\n'*}" "$(tail -n +2 <<<"$verdict")"
exit 0
