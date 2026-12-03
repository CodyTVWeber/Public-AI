#!/usr/bin/env bash
set -uo pipefail

REPO_URL="https://example.test/forge/app.git"
REF="feat/example"
NEEDS="git curl"
NEEDS_ENV=""
BUILD_CMD="make build"
START_CMD="make run"
BASE="http://localhost:3000"
HEALTH="$BASE/health"
READY_TIMEOUT=90

keep=0; dir=""; pid=""; fails=0
usage() { printf 'Usage: try-it.sh [--ref BRANCH|SHA] [--keep] [--dir DIR] [--help]\n  Clones %s at %s, builds, runs, checks, stops the app. Exit 1 on any FAIL.\n' "$REPO_URL" "$REF"; }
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
for v in $NEEDS_ENV; do [ -n "${!v:-}" ] || { echo "missing env var: $v"; exit 2; }; done

own_dir=0; [ -n "$dir" ] || { dir="$(mktemp -d)"; own_dir=1; }
cleanup() {
  [ "$keep" -eq 1 ] && { echo "kept: dir=$dir app pid=$pid log=$dir/app.log; open $BASE"; return; }
  [ -z "$pid" ] || kill "$pid" 2>/dev/null
  [ "$own_dir" -eq 0 ] || rm -rf "$dir"
}
trap cleanup EXIT

wait_ready() {
  local i=0
  until curl -fs -o /dev/null "$HEALTH"; do
    kill -0 "$pid" 2>/dev/null || { echo "FAIL app exited early; see $dir/app.log"; exit 1; }
    i=$((i + 1)); [ "$i" -lt "$READY_TIMEOUT" ] || { echo "FAIL not ready after ${READY_TIMEOUT}s; see $dir/app.log"; exit 1; }
    sleep 1
  done
}
check() {
  local name="$1" want="$2" url="$3" got
  got="$(curl -s -o /dev/null -w '%{http_code}' "$url")"
  if [ "$got" = "$want" ]; then echo "PASS $name"; else echo "FAIL $name (status $got, want $want)"; fails=$((fails + 1)); fi
}

git clone -q "$REPO_URL" "$dir" && git -C "$dir" checkout -q "$REF" || { echo "FAIL clone/checkout $REF"; exit 1; }
echo "at $(git -C "$dir" rev-parse --short HEAD)"
(cd "$dir" && eval "$BUILD_CMD") || { echo "FAIL build"; exit 1; }
(cd "$dir" && exec nohup bash -c "$START_CMD" >"$dir/app.log" 2>&1) &
pid=$!
wait_ready

check "health" 200 "$HEALTH"
check "the changed endpoint" 200 "$BASE/items/demo-1"

[ "$fails" -eq 0 ] && echo "ALL PASS" || echo "$fails FAIL"
[ "$fails" -eq 0 ]
