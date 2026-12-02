#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: post-git-check.sh [-h|--help]

Claude adapter for ../../post-git-check.sh (PostToolUse, matcher Bash). Reads hook JSON on stdin
(.tool_name, .tool_input.command, .cwd; cwd falls back to $CLAUDE_PROJECT_DIR) and returns the
core's findings as hookSpecificOutput.additionalContext. Always exits 0.
A non-Bash tool, empty output or a missing jq passes silently; unreadable JSON is scanned coarsely.
Exit: 0 always (2 only for a usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../post-git-check.sh"
input="$(cat)"
command -v jq >/dev/null 2>&1 || exit 0
[ -x "$core" ] || exit 0

flags=()
command_text="$input"
cwd=""
if jq -e 'type == "object"' <<<"$input" >/dev/null 2>&1; then
  [ "$(jq -r '.tool_name // "Bash"' <<<"$input")" = Bash ] || exit 0
  command_text="$(jq -r '.tool_input.command // ""' <<<"$input")"
  cwd="$(jq -r '.cwd // empty' <<<"$input")"
else
  flags+=(--unparsed)
fi
cwd="${cwd:-${CLAUDE_PROJECT_DIR:-}}"
[ -z "$cwd" ] || flags+=(--cwd "$cwd")

context="$("$core" "${flags[@]+"${flags[@]}"}" --command "$command_text" 2>/dev/null)" || exit 0
[ -n "$context" ] || exit 0
jq -nc --arg c "$context" '{hookSpecificOutput:{hookEventName:"PostToolUse",additionalContext:$c}}'
