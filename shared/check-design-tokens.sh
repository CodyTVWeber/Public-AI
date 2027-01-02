#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-design-tokens.sh [--root DIR]

App repos: flag raw hex/rgb/hsl colors outside configured design-system
paths (development/shared/ui/ui.md). Inline styles are allowed when values
use tokens. Libraries and pure CLIs are exempt. Exit: 0 clean, 1 findings,
2 usage
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
exec node "$here/check-design-tokens.mjs" "$@"
