#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: run-all.sh [--fast] [-j|--jobs N] [-h|--help]
Runs every *.test.sh (bash) and *.test.mjs (node --test) under pack domain trees.
  (default)  full run: every test file
  --fast     smoke tier: skips the test files whose basename is listed in
             repo/slow.list (one basename per line, the slowest quarter by wall time)
  -j, --jobs N
             test files run at once (default: RUN_ALL_JOBS, else CPU count).
             Each file's output prints when it ends; failures end with a FAIL line
Exit: 0 all passed, 1 at least one failed, 2 usage
EOF2
}

cpu_count() { getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4; }

fast=0
jobs="${RUN_ALL_JOBS:-$(cpu_count)}"
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --fast) fast=1 ;;
    -j|--jobs) jobs="${2:-}"; shift ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
case "$jobs" in ''|*[!0-9]*|0) usage >&2; exit 2 ;; esac

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
slow_list="$root/repo/slow.list"
work="$(mktemp -d "${TMPDIR:-/tmp}/run-all.XXXXXX")"
trap 'rm -rf "$work"' EXIT
count=0
skipped=0

is_slow() { [ -f "$slow_list" ] && grep -qxF -- "$(basename "$1")" "$slow_list"; }

scan_tests() {
  for tree in development repo understand writing life engineering experimental start-here shared packages/public-ai-sync; do
    [ -d "$root/$tree" ] || continue
    find "$root/$tree" -type f \( -name '*.test.sh' -o -name '*.test.mjs' \) \
      -not -path '*/setup-repo/assets/*' \
      -not -path '*/node_modules/*' \
      -print0 2>/dev/null
  done
}

run_one() {
  local t="$1" id="$2" rc
  case "$t" in
    *.test.mjs) node --test "$t" >"$work/$id.log" 2>&1 ;;
    *) bash "$t" >"$work/$id.log" 2>&1 ;;
  esac
  rc=$?
  [ "$rc" -eq 0 ] || echo "FAIL $t (exit $rc)" >>"$work/$id.log"
  echo "$rc" >"$work/$id.rc"
}

flush_done() {
  local rc_file id
  for rc_file in "$work"/*.rc; do
    [ -e "$rc_file" ] || continue
    id="$(basename "$rc_file" .rc)"
    cat "$work/$id.log"
    mv "$rc_file" "$work/$id.done"
  done
}

while IFS= read -r -d '' t; do
  if [ "$fast" -eq 1 ] && is_slow "$t"; then
    skipped=$((skipped + 1))
    continue
  fi
  count=$((count + 1))
  while [ "$(jobs -rp | wc -l)" -ge "$jobs" ]; do
    flush_done
    sleep 0.1
  done
  run_one "$t" "$count" &
done < <(sort -z < <(scan_tests))
wait
flush_done

failed="$(cat "$work"/*.done 2>/dev/null | grep -cvx 0)"
echo "run-all: $count test files, $failed failed, $skipped skipped"
[ "$failed" -eq 0 ]
