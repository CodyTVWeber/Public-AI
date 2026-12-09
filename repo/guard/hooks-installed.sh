#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: hooks-installed.sh [DIR] [-h|--help]

Checks that DIR's (default: current directory) git commit-msg hook is the one repo/install-hooks.sh
writes. Prints one line and exits 1 when it is missing or foreign; silent and 0 when installed.
Exit: 0 installed or not a git repo, 1 missing or foreign, 2 usage
EOF2
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
esac
[ $# -le 1 ] || { usage >&2; exit 2; }

dir="${1:-.}"
hooks_dir="$(git -C "$dir" rev-parse --path-format=absolute --git-path hooks 2>/dev/null)" || exit 0
hook="$hooks_dir/commit-msg"
mark='# managed-by: repo/install-hooks.sh'
if [ ! -f "$hook" ]; then
  echo "git hooks not installed: no commit-msg hook; run repo/install-hooks.sh (privacy checks run only in CI until then)"
  exit 1
fi
grep -Fq "$mark" "$hook" || {
  echo "git commit-msg hook is not this repo's; run repo/install-hooks.sh"
  exit 1
}
exit 0
