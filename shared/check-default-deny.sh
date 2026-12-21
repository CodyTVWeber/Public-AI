#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-default-deny.sh [BASE|--staged|--all]

Fails when changed SQL creates a table without enabling row level security,
disables row level security, or grants a table to anon or public
(shared/secure-by-default.md). Default BASE is HEAD. --staged is the index only.
--all scans every tracked SQL file. Tables named in .ai/secure-opt-in.json skip
the grant check.

Exit: 0 clean, 1 violations, 2 usage
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[[ $# -le 1 ]] || { usage >&2; exit 2; }
git rev-parse --git-dir >/dev/null 2>&1 || { echo "check-default-deny: not a git repo" >&2; exit 2; }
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

exec node "$here/check-default-deny.mjs" "$@"
