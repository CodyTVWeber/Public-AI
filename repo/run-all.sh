#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: run-all.sh [--fast] [-h|--help]
Runs every *.test.sh (bash) and *.test.mjs (node --test) under pack domain trees.
  (default)  full run: every test file
  --fast     smoke tier: skips the test files whose basename is listed in
             repo/slow.list (one basename per line, the slowest quarter by wall time)
Exit: 0 all passed, 1 at least one failed, 2 usage
EOF2
}

fast=0
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --fast) fast=1 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
slow_list="$root/repo/slow.list"
failed=0
count=0
skipped=0

is_slow() { [ -f "$slow_list" ] && grep -qxF -- "$(basename "$1")" "$slow_list"; }

scan_tests() {
  local glob="$1"
  for tree in development repo understand writing life engineering experimental start-here shared packages/public-ai-sync; do
    [ -d "$root/$tree" ] || continue
    find "$root/$tree" -type f -name "$glob" \
      -not -path '*/setup-repo/assets/*' \
      -not -path '*/node_modules/*' \
      -print0 2>/dev/null
  done
}

while IFS= read -r -d '' t; do
  if [ "$fast" -eq 1 ] && is_slow "$t"; then
    skipped=$((skipped + 1))
    continue
  fi
  count=$((count + 1))
  bash "$t" || failed=$((failed + 1))
done < <(sort -z < <(scan_tests '*.test.sh'))

while IFS= read -r -d '' t; do
  if [ "$fast" -eq 1 ] && is_slow "$t"; then
    skipped=$((skipped + 1))
    continue
  fi
  count=$((count + 1))
  node --test "$t" || failed=$((failed + 1))
done < <(sort -z < <(scan_tests '*.test.mjs'))

echo "run-all: $count test files, $failed failed, $skipped skipped"
[ "$failed" -eq 0 ]