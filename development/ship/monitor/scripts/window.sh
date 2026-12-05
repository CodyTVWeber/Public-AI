#!/usr/bin/env bash
set -euo pipefail

readonly MAX_TICKS=288
readonly SECONDS_PER_MINUTE=60
readonly SECONDS_PER_HOUR=3600
readonly SECONDS_PER_DAY=86400
readonly ISO_RE='^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'
readonly SPAN_RE='^([0-9]{1,7})([smhd])$'
DURATION=""
CADENCE=10m
START=""
FOREVER_CONFIRMED=false
FOREVER=false

usage() {
  cat <<'USAGE'
Usage: window.sh --duration SPAN [--cadence 10m] [--start ISO] [--forever-confirmed] [-h|--help]

Plans the monitoring window: one tick at the start (baseline) and one per cadence until the end.
  --duration  <n>s|m|h|d, required; absent or zero is refused
              "forever" also needs --forever-confirmed (user said forever twice: rules/loop-limits.md)
  --cadence   <n>s|m|h|d, default 10m; must not exceed the duration
  --start     UTC ISO-8601 (YYYY-MM-DDTHH:MM:SSZ), default the current time
Ticks are capped at 288; a capped plan sets "capped": true. A forever plan is the first 288 ticks, end null.
Stdout: {start,end,ticks:[ISO...],cadence_seconds,tick_count,capped,forever}
Exit: 0 ok, 2 usage
USAGE
}

die_usage() {
  printf 'window: %s\n' "$1" >&2
  exit 2
}

span_seconds() {
  [[ "$1" =~ $SPAN_RE ]] || die_usage "bad span '$1' (use 30m, 2h, 1d)"
  local count=$((10#${BASH_REMATCH[1]}))
  case "${BASH_REMATCH[2]}" in
    s) echo "$count" ;;
    m) echo $((count * SECONDS_PER_MINUTE)) ;;
    h) echo $((count * SECONDS_PER_HOUR)) ;;
    d) echo $((count * SECONDS_PER_DAY)) ;;
  esac
}

start_epoch() {
  local iso="$1"
  [[ "$iso" =~ $ISO_RE ]] || die_usage "bad --start '$iso'"
  jq -nr --arg iso "$iso" '$iso | fromdateiso8601 | select(todate == $iso)' || true
}

plan_json() {
  jq -nc --argjson start "$1" --argjson duration "$2" --argjson cadence "$3" --argjson max "$MAX_TICKS" --argjson forever "$FOREVER" '
    ([($duration / $cadence | floor) + 1, $max] | min) as $count
    | {
        start: ($start | todate),
        end: (if $forever then null else ($start + $duration | todate) end),
        ticks: [range(0; $count) | $start + . * $cadence | todate],
        cadence_seconds: $cadence,
        tick_count: $count,
        capped: ($forever or (($duration / $cadence | floor) + 1 > $max)),
        forever: $forever
      }'
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --forever-confirmed) FOREVER_CONFIRMED=true; shift; continue ;;
      --duration|--cadence|--start) [ $# -ge 2 ] || die_usage "$1 needs a value" ;;
    esac
    case "$1" in
      --duration) DURATION="$2" ;;
      --cadence) CADENCE="$2" ;;
      --start) START="$2" ;;
      *) die_usage "unknown argument '$1'" ;;
    esac
    shift 2
  done
}

duration_seconds() {
  [ -n "$DURATION" ] || die_usage "--duration is required (every loop needs an end time)"
  if [ "$DURATION" = forever ]; then
    [ "$FOREVER_CONFIRMED" = true ] || die_usage "forever needs --forever-confirmed after the user said it twice"
    echo $((MAX_TICKS * $1))
    return
  fi
  span_seconds "$DURATION"
}

main() {
  parse_args "$@"
  local duration_s cadence_s epoch
  cadence_s="$(span_seconds "$CADENCE")"
  duration_s="$(duration_seconds "$cadence_s")"
  [ "$DURATION" = forever ] && FOREVER=true
  [ "$duration_s" -gt 0 ] && [ "$cadence_s" -gt 0 ] || die_usage "duration and cadence must be positive"
  [ "$cadence_s" -le "$duration_s" ] || die_usage "cadence exceeds duration"
  epoch="$(start_epoch "${START:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}")"
  [ -n "$epoch" ] || die_usage "bad --start '$START'"
  plan_json "$epoch" "$duration_s" "$cadence_s"
}

main "$@"
