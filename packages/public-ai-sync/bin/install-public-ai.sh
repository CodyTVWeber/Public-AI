#!/usr/bin/env bash
set -euo pipefail

fail_missing() {
  printf 'public-ai-install: missing %s\n' "$1" >&2
  exit 1
}

consumer_root() {
  if [ "${1:-}" != "" ]; then
    printf '%s\n' "$1"
    return
  fi
  if [ "${PUBLIC_AI_SYNC_ROOT:-}" != "" ]; then
    printf '%s\n' "$PUBLIC_AI_SYNC_ROOT"
    return
  fi
  pwd
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
sync="$here/sync.mjs"
command -v node >/dev/null 2>&1 || fail_missing node
[ -f "$sync" ] || fail_missing sync.mjs
PUBLIC_AI_SYNC_ROOT="$(consumer_root "${1:-}")"
export PUBLIC_AI_SYNC_ROOT
exec node "$sync"
