#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: plan-implement-review_defaults.sh [--max-rounds [--count N]] [--large-at] [--verify-rounds] [--count N]
Round and criteria-list defaults for plan-implement-review. Only source for those numbers.
  (no flags)          JSON {max_rounds,max_rounds_large,criteria_large,max_verify_rounds,large,count}
  --max-rounds        print max_rounds (with --count: large cap when count >= criteria_large)
  --large-at          print criteria_large
  --verify-rounds     print max_verify_rounds
  --count N           include count and large in JSON; with --max-rounds print the cap for that N
Exit: 0 ok, 2 usage
USAGE
}

main() {
  local mode="" count=""
  parse_args mode count "$@"
  emit "$mode" "$count"
}

parse_args() {
  local -n out_mode="$1" out_count="$2"
  shift 2
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --max-rounds) take_mode out_mode max; shift ;;
      --large-at) take_mode out_mode large; shift ;;
      --verify-rounds) take_mode out_mode verify; shift ;;
      --count)
        [[ $# -ge 2 && "$2" =~ ^[0-9]+$ ]] || die "bad --count: ${2:-}"
        out_count="$2"
        shift 2 ;;
      *) die "unknown argument: $1" ;;
    esac
  done
}

emit() {
  case "$1" in
    max) print_max "$2" ;;
    large) printf '%s\n' "$CRITERIA_LARGE" ;;
    verify) printf '%s\n' "$MAX_VERIFY_ROUNDS" ;;
    "") print_json "$2" ;;
  esac
}

print_json() {
  local n="${1:-}" max large=false
  max="$(print_max "$n")"
  is_large "$n" && large=true
  jq -n \
    --argjson max_rounds "$max" \
    --argjson max_rounds_large "$MAX_ROUNDS_LARGE" \
    --argjson criteria_large "$CRITERIA_LARGE" \
    --argjson max_verify_rounds "$MAX_VERIFY_ROUNDS" \
    --argjson large "$large" \
    --arg count "$n" \
    '{
      max_rounds: $max_rounds,
      max_rounds_large: $max_rounds_large,
      criteria_large: $criteria_large,
      max_verify_rounds: $max_verify_rounds,
      large: $large,
      count: (if $count == "" then null else ($count | tonumber) end)
    }'
}

print_max() {
  local n="${1:-}"
  if [[ -n "$n" ]] && (( n >= CRITERIA_LARGE )); then
    printf '%s\n' "$MAX_ROUNDS_LARGE"
  else
    printf '%s\n' "$MAX_ROUNDS"
  fi
}

is_large() {
  local n="${1:-}"
  [[ -n "$n" ]] && (( n >= CRITERIA_LARGE ))
}

take_mode() {
  local -n slot="$1"
  [[ -z "$slot" ]] || die "one output flag only"
  slot="$2"
}

die() { echo "plan-implement-review_defaults: $*" >&2; exit 2; }

MAX_ROUNDS=3
MAX_ROUNDS_LARGE=5
CRITERIA_LARGE=7
MAX_VERIFY_ROUNDS=3

main "$@"
