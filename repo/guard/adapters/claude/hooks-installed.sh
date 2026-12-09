#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: hooks-installed.sh [-h|--help]

Claude adapter for ../../hooks-installed.sh (SessionStart). Reads hook JSON on stdin (.cwd), runs the
core on that directory (default: $CLAUDE_PROJECT_DIR, else the current directory) and prints
hookSpecificOutput.additionalContext only when the git hooks are missing or foreign.
Exit: 0 always (2 for a usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../hooks-installed.sh"
command -v jq >/dev/null 2>&1 || exit 0
input="$(cat 2>/dev/null || true)"
cwd="$(jq -r '.cwd // empty' <<<"$input" 2>/dev/null || true)"
msg="$("$core" "${cwd:-${CLAUDE_PROJECT_DIR:-.}}" 2>/dev/null)" || true
[ -n "$msg" ] || exit 0
jq -nc --arg ctx "$msg" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$ctx}}'
exit 0
