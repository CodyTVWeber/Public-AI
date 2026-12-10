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
OPEN_URL="$BASE/"
READY_TIMEOUT=90
MANUAL=1
LOG_EVIDENCE=1
LOG_FILTER="REPLACE: ERROR|Exception|your-marker"
LOG_LOOK_FOR="REPLACE: the log line that must appear after the click"
LOG_ABSENT="REPLACE: the line or pattern that must not appear"
MANUAL_STEPS=(
  "REPLACE: what to click or type | REPLACE: what to see"
  "REPLACE: second action | REPLACE: second expected sight"
)

mode=run; follow=0; open_page=1; dir=""; pid=""; fails=0
usage() {
  printf 'Usage: try-it.sh [--ref BRANCH|SHA] [--dir DIR] [--no-open] [--check] [--stop] [--logs [-f]] [--keep] [--help]\n'
  printf '  Clones %s at %s, builds, runs, checks. Exit 1 on any FAIL.\n' "$REPO_URL" "$REF"
  printf '  A manual step exists: leaves the app running, opens %s (skipped with --no-open or headless), prints MANUAL STEPS.\n' "$OPEN_URL"
  printf '  --logs prints the log records matching LOG_FILTER (-f follows).\n'
  printf '  --check re-runs the checks on the running app; --stop stops it; --keep is accepted (the default when a manual step exists).\n'
}
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --ref) REF="$2"; shift 2 ;;
    --dir) dir="$2"; shift 2 ;;
    --keep) shift ;;
    --no-open) open_page=0; shift ;;
    --check) mode=check; shift ;;
    --stop) mode=stop; shift ;;
    --logs) mode=logs; shift ;;
    -f) follow=1; shift ;;
    *) usage >&2; exit 2 ;;
  esac
done

for c in $NEEDS; do command -v "$c" >/dev/null || { echo "missing prerequisite: $c"; exit 2; }; done
for v in $NEEDS_ENV; do [ -n "${!v:-}" ] || { echo "missing env var: $v"; exit 2; }; done

own_dir=0
[ -n "$dir" ] || { dir="${TMPDIR:-/tmp}"; dir="${dir%/}/try-it-app"; own_dir=1; }

fail_cleanup() {
  stop_app
  [ "$own_dir" -eq 0 ] || echo "failed start: log kept at $dir/app.log"
}

stop_app() {
  read_pid
  app_up && kill "$pid" 2>/dev/null
  rm -f "$dir/app.pid"
}
read_pid() { pid="$(cat "$dir/app.pid" 2>/dev/null || true)"; }
app_up() { [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; }
wait_ready() {
  local i=0
  until curl -fs -o /dev/null "$HEALTH"; do
    kill -0 "$pid" 2>/dev/null || { echo "FAIL app exited early; see $dir/app.log"; exit 1; }
    i=$((i + 1)); [ "$i" -lt "$READY_TIMEOUT" ] || { echo "FAIL not ready after ${READY_TIMEOUT}s; see $dir/app.log"; exit 1; }
    sleep 1
  done
}
run_checks() {
  BODY='{"id":"demo-1","name":"demo"}' check "new endpoint creates an item" "POST $BASE/items" '201 "id":"demo-1"'
  check "new item reads back" "GET $BASE/items/demo-1" '200 "name":"demo"'
  [ "$fails" -eq 0 ] && echo "ALL PASS" || echo "$fails FAIL"
  [ "$fails" -eq 0 ]
}
check() {
  local name="$1" req="$2" expect="$3" body="${BODY:-}" method url want frag out code resp
  method="${req%% *}"; url="${req#* }"; want="${expect%% *}"; frag="${expect#* }"
  echo "--- $name"
  echo "> $method $url${body:+ $body}"
  if [ -n "$body" ]; then
    out="$(curl -s -X "$method" -H 'Content-Type: application/json' -d "$body" -w '\n%{http_code}' "$url")"
  else
    out="$(curl -s -X "$method" -w '\n%{http_code}' "$url")"
  fi
  code="${out##*$'\n'}"; resp="${out%$'\n'*}"
  echo "< $code"; echo "$resp"
  if [ "$code" = "$want" ] && [[ "$resp" == *"$frag"* ]]; then echo "PASS $name"; else echo "FAIL $name (status $code, want $want; body must contain $frag)"; fails=$((fails + 1)); fi
}
open_target() {
  [ "$open_page" -eq 1 ] || return 0
  [ -z "${CI:-}" ] || return 0
  case "$(uname -s)" in
    Darwin) open "$OPEN_URL" ;;
    *) { [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v xdg-open >/dev/null; } && xdg-open "$OPEN_URL" ;;
  esac >/dev/null 2>&1 || true
}
print_log_steps() {
  echo "  Log:     $dir/app.log"
  echo "  Follow:  tail -f $dir/app.log"
  echo "  Records: bash $0 --logs [-f] --dir $dir   (filter: $LOG_FILTER)"
  echo "  Look for: $LOG_LOOK_FOR"
  echo "  Must be absent: $LOG_ABSENT"
}
print_manual_steps() {
  local i=0 s
  echo
  echo "MANUAL STEPS (app is running at $BASE)"
  for s in "${MANUAL_STEPS[@]}"; do
    i=$((i + 1)); echo "  $i. do: ${s%% | *}"; echo "     see: ${s#* | }"
  done
  [ "$LOG_EVIDENCE" -eq 0 ] || print_log_steps
  echo "  Confirm: bash $0 --check --dir $dir"
  echo "  Stop:    bash $0 --stop --dir $dir"
}

case "$mode" in
  stop)
    read_pid
    app_up && echo "stopping app pid=$pid" || echo "no running app in $dir"
    stop_app; exit 0 ;;
  logs)
    [ -f "$dir/app.log" ] || { echo "FAIL no log in $dir; run try-it.sh first"; exit 1; }
    if [ "$follow" -eq 1 ]; then tail -f "$dir/app.log" | grep -E --line-buffered "$LOG_FILTER"; else grep -E "$LOG_FILTER" "$dir/app.log"; fi
    exit 0 ;;
  check)
    read_pid
    app_up || { echo "FAIL no running app in $dir; run try-it.sh first"; exit 1; }
    run_checks; exit $? ;;
esac

if [ -f "$dir/app.pid" ]; then stop_app; fi
if [ "$own_dir" -eq 1 ]; then rm -rf "$dir"; fi
trap fail_cleanup EXIT
git clone -q "$REPO_URL" "$dir" && git -C "$dir" checkout -q "$REF" || { echo "FAIL clone/checkout $REF"; exit 1; }
echo "at $(git -C "$dir" rev-parse --short HEAD)"
(cd "$dir" && eval "$BUILD_CMD") || { echo "FAIL build"; exit 1; }
(cd "$dir" && trap '' HUP && exec bash -c "$START_CMD" >"$dir/app.log" 2>&1) &
pid=$!
echo "$pid" > "$dir/app.pid"
wait_ready

run_checks; rc=$?
if [ "$MANUAL" -eq 1 ] && [ "$rc" -eq 0 ]; then
  trap - EXIT
  open_target
  print_manual_steps
  exit 0
fi
stop_app
[ "$own_dir" -eq 0 ] || rm -rf "$dir"
trap - EXIT
exit "$rc"
