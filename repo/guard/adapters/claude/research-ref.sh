#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: research-ref.sh [-h|--help]

Claude adapter for ../../research-ref.sh (SessionStart). Reads hook JSON on stdin (.cwd), runs the
core on that directory (default: $CLAUDE_PROJECT_DIR, else the current directory) and prints
hookSpecificOutput.additionalContext only when the checkout is behind the default branch.
Silent otherwise. Env: RESEARCH_REF_TIMEOUT as in the core.
Exit: 0 always (2 for a usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../research-ref.sh"
command -v jq >/dev/null 2>&1 || exit 0
input="$(cat 2>/dev/null || true)"
cwd="$(jq -r '.cwd // empty' <<<"$input" 2>/dev/null || true)"
report="$("$core" "${cwd:-${CLAUDE_PROJECT_DIR:-.}}" 2>/dev/null)" || true
[ -n "$report" ] || exit 0
behind="$(jq -r '.behind' <<<"$report" 2>/dev/null)"
[ "${behind:-0}" -gt 0 ] 2>/dev/null || exit 0
stale=""
[ "$(jq -r '.fetched' <<<"$report")" = false ] && stale=" (fetch failed; ref may be stale)"
sha="$(jq -r '.sha' <<<"$report")"
ctx="$(jq -r '.ref' <<<"$report") @ ${sha:0:9}, local behind $behind — research from origin ref per rules/research-latest-main.md$stale"
jq -nc --arg ctx "$ctx" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$ctx}}'
exit 0
