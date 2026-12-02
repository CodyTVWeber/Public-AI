#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: lint-explainer.sh [-h|--help]

Claude adapter for ../../lint-explainer.sh (PostToolUse, matcher Write|Edit). Reads hook JSON on
stdin (.tool_input.file_path); checks *.html files that exist, skipping paths under /templates/.
Core failures go to stderr and the adapter exits 2 so the agent fixes the edit.
Exit: 0 ok or not applicable, 2 check failed (or usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../lint-explainer.sh"
command -v jq >/dev/null 2>&1 || exit 0
file="$(jq -r '.tool_input.file_path // empty' 2>/dev/null || true)"
case "$file" in
  */templates/*) exit 0 ;;
  *.html) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0
"$core" "$file"
[ "$?" -eq 0 ] || exit 2
