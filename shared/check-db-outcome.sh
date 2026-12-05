#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-db-outcome.sh [BASE|--staged|--all]

Fails when a test file quotes one migration file instead of asserting database outcome
(shared/db-outcome-tests.md). Default BASE is HEAD. File selection matches lint-docs.sh:
added and modified versus BASE, plus untracked. --staged is the index only. --all scans
every matching test file. Skips path regexes in .dboutcomeexempt.

Exit: 0 clean, 1 violations, 2 usage
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[[ $# -le 1 ]] || { usage >&2; exit 2; }
git rev-parse --git-dir >/dev/null 2>&1 || { echo "check-db-outcome: not a git repo" >&2; exit 2; }
case "${1:-}" in
  --staged|--all) ;;
  "") ;;
  -*) usage >&2; exit 2 ;;
  *)
    git rev-parse --verify --quiet "${1}^{commit}" >/dev/null || {
      echo "bad base: $1" >&2
      exit 2
    }
    ;;
esac

staged_has_test() {
  git diff --cached --name-only --diff-filter=ACM \
    | grep -Eq '(^|/)[^/]*(\.(test|spec)|_test)\.(js|jsx|ts|tsx|mjs|cjs|go|py)$'
}

if [ "${1:-}" = "--staged" ] && ! staged_has_test; then
  exit 0
fi
exec node "$here/check-db-outcome.mjs" "$@"