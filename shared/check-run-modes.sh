#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-run-modes.sh [--root DIR]

App repos (server or UI present) must ship run/run.sh, the run-mode presets and
actions, and a human-first README boot section (shared/run-modes.md). Libraries
and pure CLIs are exempt. Exit: 0 clean, 1 missing pieces, 2 usage
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
exec node "$here/check-run-modes.mjs" "$@"
