WAIT_MIN=60
WAIT_MAX_RUNNING=300
WAIT_MAX_IDLE=1200
WAIT_STEP=30

wait_file() {
  printf '%s.wait\n' "${1%.json}"
}

check_seconds() {
  case "$2" in
    "" | *[!0-9]* | 0*) die 2 "$1 must be a positive integer of seconds (got '$2')" ;;
  esac
}

pipeline_active() {
  jq -e '.snapshot.pipeline.status | IN("running", "pending")' <<<"$1" >/dev/null
}

changed_since_last() {
  jq -e '.first or (.changes | length) > 0' <<<"$1" >/dev/null
}

previous_wait() {
  local file
  file=$(wait_file "$1")
  if [ -f "$file" ]; then tr -d '[:space:]' <"$file"; else printf '0'; fi
}

next_wait_s() {
  local prev=$1 cap
  if changed_since_last "$2" || [ "$prev" -le 0 ]; then
    printf '%s' "$WAIT_MIN"
    return 0
  fi
  cap=$WAIT_MAX_IDLE
  ! pipeline_active "$2" || cap=$WAIT_MAX_RUNNING
  prev=$((prev + WAIT_STEP))
  [ "$prev" -le "$cap" ] || prev=$cap
  [ "$prev" -ge "$WAIT_MIN" ] || prev=$WAIT_MIN
  printf '%s' "$prev"
}

save_wait() {
  printf '%s\n' "$2" >"$(wait_file "$1")"
}
