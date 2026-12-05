#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: lint-docs.sh [-h|--help]

Claude adapter for ../../../lint-docs.sh (PostToolUse, matcher Write|Edit). Reads hook JSON on stdin
(.tool_input.file_path), runs the core with --file, and on a violation writes the findings to
stderr and exits 2 so the agent fixes the edit. Other files' violations are not reported.
Exit: 0 clean or not a Markdown file, 2 violation (or usage error)
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
core="$here/../../lint-docs.sh"
[ -x "$core" ] || core="$here/../../../lint-docs.sh"
command -v jq >/dev/null 2>&1 || exit 0
target="$(jq -r '.tool_input.file_path // empty' 2>/dev/null)"
[[ "$target" == *.md ]] || exit 0
report="$("$core" --file "$target" 2>/dev/null)" && exit 0
violations="$(jq -c '.violations' <<<"$report" 2>/dev/null)" || exit 0
printf 'docs check failed in %s (rules/docs-current-or-dated.md). This edit fails until the file meets the rule: %s\n' \
  "$(jq -r '.violations[0].file' <<<"$report")" "$violations" >&2
exit 2
