#!/usr/bin/env bash
set -euo pipefail

main() {
  local file json
  [ $# -ge 1 ] || { usage >&2; exit 2; }
  case "$1" in -h|--help) usage; exit 0 ;; -*) usage >&2; exit 2 ;; esac
  [ $# -eq 1 ] || { usage >&2; exit 2; }
  file="$1"
  [ -f "$file" ] || { echo "$LABEL: no such file: $file" >&2; exit 3; }
  json="$(report "$file")"
  printf '%s\n' "$json"
  [ "$(jq -r '.stop' <<<"$json")" = true ]
}

report() {
  jq -c --argjson need "$CONSECUTIVE_CLEAN" '
    (if type == "array" then . else .rounds end) as $rounds
    | ($rounds | map(if type == "boolean" then {clean:.} else . end)) as $rows
    | ($rows | length) as $n
    | (if $n >= 2 and $rows[-1].clean and $rows[-2].clean then $need else
         (if $n >= 1 and $rows[-1].clean then 1 else 0 end)
       end) as $streak
    | {
        stop: ($streak >= $need),
        streak: $streak,
        rounds: $n,
        reason: (if $streak >= $need then "two consecutive clean" else "need two consecutive clean" end)
      }
  ' "$1"
}

usage() {
  cat <<'USAGE'
Usage: contract-review_early-exit.sh PASSES.json
PASSES.json: {"rounds":[{"clean":true|false}, ...]} or an array of booleans.
Stop when the last two rounds are clean.
Stdout: {stop, streak, rounds, reason}
Exit: 0 stop, 1 continue, 2 usage, 3 missing
USAGE
}

LABEL=contract-review_early-exit
CONSECUTIVE_CLEAN=2
main "$@"
