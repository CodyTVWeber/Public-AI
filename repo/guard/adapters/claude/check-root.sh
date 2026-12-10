#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-root.sh [-h|--help]

Claude adapter for ../../../check-root.sh --path (PreToolUse, matcher Write|Edit|MultiEdit).
Reads hook JSON on stdin (.tool_input.file_path or .tool_input.path), runs the core, and on an
unlisted root name writes hookSpecificOutput.permissionDecision deny with the core's message
(domain rule + propose a domain path). Listed or outside the repo: no output.
Exit: 0 always (2 for a usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../../check-root.sh"
input="$(cat)"

emit_deny() {
  local reason="$1"
  if command -v jq >/dev/null 2>&1; then
    jq -nc --arg r "$reason" \
      '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$reason"
  fi
}

command -v jq >/dev/null 2>&1 || exit 0
jq -e 'type == "object"' <<<"$input" >/dev/null 2>&1 || exit 0
tool="$(jq -r '.tool_name // empty' <<<"$input")"
case "$tool" in
  Write|Edit|MultiEdit) ;;
  *) exit 0 ;;
esac
target="$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$input")"
[ -n "$target" ] || exit 0
out="$("$core" --path "$target" 2>&1)"
rc=$?
[ "$rc" -eq 0 ] && exit 0
emit_deny "$out"
exit 0
