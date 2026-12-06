#!/usr/bin/env bash
set -uo pipefail

REF="cursor/change-pipeline-floor-6530"
KEEP=0
DIR=""

usage() { printf 'Usage: try-it.sh [--ref BRANCH|SHA] [--keep] [--dir DIR] [--help]\n  Checks the phase alias in this checkout. TRY_IT_URL set: git clone that url first.\n'; }

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --ref) REF="$2"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --dir) DIR="$2"; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

OWN=0
[ -n "$DIR" ] || { DIR="$(mktemp -d)"; OWN=1; }
cleanup() {
  if [ "$KEEP" -eq 1 ]; then echo "kept: dir=$DIR"; return; fi
  [ "$OWN" -eq 0 ] || rm -rf "$DIR"
}
trap cleanup EXIT

command -v git >/dev/null || { echo "missing prerequisite: git"; exit 2; }
command -v jq >/dev/null || { echo "missing prerequisite: jq"; exit 2; }
if [ -n "${TRY_IT_URL:-}" ]; then
  git clone -q --branch "$REF" "$TRY_IT_URL" "$DIR/src" || { echo "FAIL clone $REF"; exit 1; }
  SRC="$DIR/src"
else
  SRC="$(cd "$(dirname "$0")/../../../../.." && pwd)"
fi

wait_ready() {
  local i=0
  until [ -x "$SRC/development/chains/plan-implement-review/scripts/pir-args.sh" ]; do
    i=$((i + 1))
    [ "$i" -lt 5 ] || { echo "FAIL not ready"; exit 1; }
  done
}
wait_ready

ARGS="$SRC/development/chains/plan-implement-review/scripts/pir-args.sh"
FULL="plan,implement,review,verify,watch,deploy,monitor"
WATCH="plan,implement,review,verify,watch"
got="$( "$ARGS" "x phases=pirvwdm" | jq -r '.phases | join(",")' )"
echo "> phases=pirvwdm"
echo "< $got"
if [ "$got" = "$FULL" ]; then echo "PASS pirvwdm includes monitor"; else echo "FAIL pirvwdm includes monitor"; exit 1; fi
bare="$( "$ARGS" "x" | jq -r '.phases | join(",")' )"
echo "> default phases"
echo "< $bare"
if [ "$bare" = "$WATCH" ]; then echo "PASS named chain still stops at watch"; else echo "FAIL named chain still stops at watch"; exit 1; fi
echo "ALL PASS"
