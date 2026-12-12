#!/usr/bin/env bash
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_URL="${TRY_IT_URL:-$(cd "$HERE/../../../../.." && pwd)}"
REF="cursor/morning-brief-suggested-time-fdc1"
NEEDS="git node"
READY_TIMEOUT=20

keep=0; dir=""; fails=0
usage() { printf 'Usage: try-it.sh [--ref BRANCH|SHA] [--keep] [--dir DIR] [--help]\n  Clones %s at %s, runs brief --source fixture --no-print, checks sample-brief labels. Exit 1 on any FAIL.\n' "$REPO_URL" "$REF"; }
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --ref) REF="$2"; shift 2 ;;
    --keep) keep=1; shift ;;
    --dir) dir="$2"; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

for c in $NEEDS; do command -v "$c" >/dev/null || { echo "missing prerequisite: $c"; exit 2; }; done

own_dir=0; [ -n "$dir" ] || { dir="$(mktemp -d)"; own_dir=1; }
cleanup() {
  [ "$keep" -eq 1 ] && { echo "kept: dir=$dir"; return; }
  [ "$own_dir" -eq 0 ] || rm -rf "$dir"
}
trap cleanup EXIT

wait_ready() {
  local i=0 pack="$1"
  until [ -f "$pack/brief.mjs" ] && [ -f "$pack/fixtures/sample-brief.txt" ]; do
    i=$((i + 1)); [ "$i" -lt "$READY_TIMEOUT" ] || { echo "FAIL not ready after ${READY_TIMEOUT}s"; exit 1; }
    sleep 1
  done
}

src="$dir/src"
git clone -q --branch "$REF" "$REPO_URL" "$src" || { echo "FAIL clone/checkout $REF"; exit 1; }
echo "at $(git -C "$src" rev-parse --short HEAD)"
pack="$src/life/morning-brief"
wait_ready "$pack"

pdf="$dir/brief.pdf"
cmd=(node "$pack/brief.mjs" --source fixture --no-print --out "$pdf" --date 2026-12-06)
echo "> ${cmd[*]}"
out="$("${cmd[@]}" 2>&1)"
rc=$?
echo "< exit $rc"
echo "$out"
[ "$rc" -eq 0 ] && [ -f "$pdf" ] && echo "PASS brief fixture pdf" || { echo "FAIL brief fixture pdf"; fails=$((fails + 1)); }

sample="$pack/fixtures/sample-brief.txt"
echo "> grep sample-brief.txt lines in PDF"
while IFS= read -r line || [ -n "$line" ]; do
  [ -z "$line" ] && continue
  echo "> line: $line"
  escaped="$(printf '%s' "$line" | sed 's/\\/\\\\/g; s/(/\\(/g; s/)/\\)/g')"
  if grep -Fq -- "$escaped" "$pdf"; then
    echo "PASS $line"
  else
    echo "FAIL missing $line"
    fails=$((fails + 1))
  fi
done < "$sample"

[ "$fails" -eq 0 ] && echo "ALL PASS" || echo "$fails FAIL"
[ "$fails" -eq 0 ]
