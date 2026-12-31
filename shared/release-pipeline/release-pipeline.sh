#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="${RELEASE_PIPELINE_ROOT:-$(pwd)}"

usage() {
  cat <<'EOF'
Usage: release-pipeline.sh <command> [args]
Commands: config-check
EOF
}

cmd="${1:-}"
[ -n "$cmd" ] || { usage >&2; exit 2; }
shift || true

case "$cmd" in
  -h|--help) usage; exit 0 ;;
  config-check) node "$here/config-check.mjs" "$root" "$@" ;;
  *) usage >&2; exit 2 ;;
esac
