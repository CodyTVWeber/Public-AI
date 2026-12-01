#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: push-mr-guard.sh [-h|--help]

Claude adapter for ../../push-mr-guard.sh (PreToolUse, matcher Bash). Reads hook JSON on stdin
(.tool_name, .tool_input.command, .cwd), runs the core and maps its verdict:
  deny -> reason on stderr, exit 2 (blocks the call)
  ask  -> hookSpecificOutput.permissionDecision "ask" with the reason, exit 0
  none -> no output, exit 0
A non-Bash tool or empty input passes. Unreadable JSON: the raw text is scanned coarsely.
Exit: 0 allow or ask, 2 block
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../push-mr-guard.sh"
input="$(cat)"

ask() {
  if command -v jq >/dev/null 2>&1; then
    jq -nc --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"ask",permissionDecisionReason:$r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"%s"}}\n' "$1"
  fi
}

flags=()
command_text="$input"
if command -v jq >/dev/null 2>&1 && jq -e 'type == "object"' <<<"$input" >/dev/null 2>&1; then
  [ "$(jq -r '.tool_name // "Bash"' <<<"$input")" = Bash ] || exit 0
  command_text="$(jq -r '.tool_input.command // ""' <<<"$input")"
else
  flags+=(--unparsed)
fi

verdict="$("$core" "${flags[@]+"${flags[@]}"}" --command "$command_text" 2>/dev/null)"
case "${verdict%%$'\n'*}" in
  deny) tail -n +2 <<<"$verdict" >&2; exit 2 ;;
  ask) ask "$(tail -n +2 <<<"$verdict")" ;;
esac
exit 0
