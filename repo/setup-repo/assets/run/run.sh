#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/.." && pwd)"
log_dir="${XDG_STATE_HOME:-$HOME/.local/state}/run-modes"
mkdir -p "$log_dir"
log_path="$log_dir/$(basename "$root").log"
pidfile="${PIDFILE:-$log_dir/$(basename "$root").pid}"
build=""; services=""; debug="off"; data="seed"
NAME_MARK='^(PROD_|PRODUCTION_)|_(PROD|PRODUCTION)_'
VALUE_MARK='(^|[./:_-])(prod|production)([./:_-]|$)'

while [ $# -gt 0 ]; do
  case "$1" in
    --build) build="${2:-}"; shift 2 ;;
    --services) services="${2:-}"; shift 2 ;;
    --debug) debug="${2:-}"; shift 2 ;;
    --data) data="${2:-}"; shift 2 ;;
    -h|--help)
      cat <<'USAGE'
Usage: run/run.sh --build release|dev --services real|mock|chaos [--debug on|off] [--data seed|empty]

Engine for app boot presets. Set APP_START, APP_HEALTH, APP_URL for this app.
See shared/run-modes.md. Start/stop and readiness: shared/local-stack.md.
Every preset refuses production endpoints and credentials.
USAGE
      exit 0
      ;;
    *)
      echo "Usage: run/run.sh --build release|dev --services real|mock|chaos [--debug on|off] [--data seed|empty]" >&2
      exit 2
      ;;
  esac
done

[ -n "$build" ] && [ -n "$services" ] || {
  echo "Usage: run/run.sh --build release|dev --services real|mock|chaos [--debug on|off] [--data seed|empty]" >&2
  exit 2
}
case "$build" in release|dev) ;; *) echo "bad --build: $build" >&2; exit 2 ;; esac
case "$services" in real|mock|chaos) ;; *) echo "bad --services: $services" >&2; exit 2 ;; esac
case "$debug" in on|off) ;; *) echo "bad --debug: $debug" >&2; exit 2 ;; esac
case "$data" in seed|empty) ;; *) echo "bad --data: $data" >&2; exit 2 ;; esac

name_is_prod() {
  printf '%s' "$1" | grep -Eqi "$NAME_MARK"
}

value_looks_prod() {
  printf '%s' "$1" | grep -Eqi "$VALUE_MARK"
}

scan_env_value() {
  local name="$1" value="$2"
  case "$name" in
    *URL|*HOST|*ENDPOINT|*SECRET|*TOKEN|*KEY|*PASSWORD|*DSN|*CREDENTIAL*|*DATABASE*|APP_START|APP_HEALTH) ;;
    *) return 0 ;;
  esac
  value_looks_prod "$value" || return 0
  echo "run refuses production credential or endpoint in $name" >&2
  exit 2
}

refuse_production() {
  local name value
  while IFS='=' read -r name value; do
    [ -n "$name" ] || continue
    case "$name" in NODE_ENV|npm_config_production|BUN_ENV) continue ;; esac
    if name_is_prod "$name"; then
      echo "run refuses production credential or endpoint: $name" >&2
      exit 2
    fi
    scan_env_value "$name" "$value"
  done < <(env)
}

refuse_production

if [ "$debug" = "on" ]; then
  export RUN_DEBUG_HOST="${RUN_DEBUG_HOST:-localhost}"
fi
export RUN_BUILD="$build" RUN_SERVICES="$services" RUN_DEBUG="$debug" RUN_DATA="$data"
export RUN_LOG="$log_path" RUN_ROOT="$root" RUN_PIDFILE="$pidfile"

APP_START="${APP_START:-}"
APP_HEALTH="${APP_HEALTH:-}"
APP_URL="${APP_URL:-http://localhost:3000}"
[ -n "$APP_START" ] || {
  echo "set APP_START to the app boot command for build=$build services=$services" >&2
  exit 3
}

if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
  echo "already running pid=$(cat "$pidfile") url=$APP_URL log=$log_path"
  exit 0
fi

: >"$log_path"
(
  cd "$root"
  bash -c "$APP_START"
) >>"$log_path" 2>&1 &
echo $! >"$pidfile"

deadline=$((SECONDS + 60))
while [ "$SECONDS" -lt "$deadline" ]; do
  if [ -n "$APP_HEALTH" ] && curl -fsS "$APP_HEALTH" >/dev/null 2>&1; then
    echo "url=$APP_URL log=$log_path"
    exit 0
  fi
  if [ -z "$APP_HEALTH" ] && curl -fsS "$APP_URL" >/dev/null 2>&1; then
    echo "url=$APP_URL log=$log_path"
    exit 0
  fi
  sleep 1
done

echo "not healthy within 60s; log=$log_path" >&2
exit 1
