#!/usr/bin/env bash
set -uo pipefail

die() { echo "wait-until: $*" >&2; usage >&2; exit 2; }

usage() {
  cat <<'EOT'
Usage: wait-until.sh [--port N]... [--file PATH]... [--log PATH --match ERE]... [--exit-file PATH] [--timeout S] [--interval S]
Blocks until every condition holds, polling each --interval seconds (default 1; fractions ok), at most --timeout seconds (default 300).
  --port N           nc -z localhost N succeeds
  --file PATH        path exists
  --log PATH --match ERE   grep -E ERE finds a line in the log (each --match pairs with the nearest --log before it)
  --exit-file PATH   path exists; its content is the job's exit code. Nonzero code → exit with it at once (the other conditions will never hold)
Replaces fixed `sleep N`: returns the moment the condition holds.
Exit: 0 all hold, 1 timeout (prints waited-for and last log lines), 2 usage, else the code read from --exit-file.
EOT
}

ports=(); files=(); logs=(); matches=(); exitfile=""
timeout=300; interval=1; lastlog=""

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --port|--file|--log|--match|--exit-file|--timeout|--interval)
      [ $# -ge 2 ] || die "$1 needs a value"
      case "$1" in
        --port) ports+=("$2") ;;
        --file) files+=("$2") ;;
        --log) lastlog="$2" ;;
        --match) [ -n "$lastlog" ] || die "--match needs a --log before it"; logs+=("$lastlog"); matches+=("$2") ;;
        --exit-file) exitfile="$2" ;;
        --timeout) timeout="$2" ;;
        --interval) interval="$2" ;;
      esac
      shift 2 ;;
    *) die "unknown argument: $1" ;;
  esac
done

numre='^[0-9]+([.][0-9]+)?$'
[[ "$timeout" =~ $numre ]] || die "--timeout must be a number"
[[ "$interval" =~ $numre ]] || die "--interval must be a number"
for p in ${ports[@]+"${ports[@]}"}; do [[ "$p" =~ ^[0-9]+$ ]] || die "--port must be an integer"; done
[ $((${#ports[@]} + ${#files[@]} + ${#matches[@]})) -gt 0 ] || [ -n "$exitfile" ] || die "no condition given"

tries="$(awk -v t="$timeout" -v i="$interval" 'BEGIN { if (i <= 0) i = 0.01; n = int(t / i); if (n * i < t) n++; print (n < 1 ? 1 : n) }')"

pending() {
  local i
  for i in ${ports[@]+"${ports[@]}"}; do nc -z localhost "$i" >/dev/null 2>&1 || { echo "port $i"; return 1; }; done
  for i in ${files[@]+"${files[@]}"}; do [ -e "$i" ] || { echo "file $i"; return 1; }; done
  i=0
  while [ "$i" -lt "${#matches[@]}" ]; do
    grep -Eq -- "${matches[$i]}" "${logs[$i]}" 2>/dev/null || { echo "log ${logs[$i]} matching ${matches[$i]}"; return 1; }
    i=$((i + 1))
  done
  [ -z "$exitfile" ] || [ -e "$exitfile" ] || { echo "exit-file $exitfile"; return 1; }
  return 0
}

exit_code() {
  local c
  c="$(tr -d '[:space:]' < "$exitfile" 2>/dev/null)"
  [[ "$c" =~ ^[0-9]+$ ]] && [ "$c" -le 255 ] && echo "$c" || echo 0
}

n=0
while :; do
  if [ -n "$exitfile" ] && [ -e "$exitfile" ]; then
    code="$(exit_code)"
    if [ "$code" -ne 0 ]; then
      echo "wait-until: job exited $code ($exitfile)" >&2
      for l in ${logs[@]+"${logs[@]}"}; do tail -n 10 "$l" >&2 2>/dev/null; done
      exit "$code"
    fi
  fi
  waiting="$(pending)" && exit 0
  n=$((n + 1))
  if [ "$n" -ge "$tries" ]; then
    echo "wait-until: timeout after ${timeout}s waiting for: $waiting" >&2
    for l in ${logs[@]+"${logs[@]}"}; do
      echo "--- last lines of $l" >&2
      tail -n 10 "$l" >&2 2>/dev/null
    done
    exit 1
  fi
  sleep "$interval"
done
