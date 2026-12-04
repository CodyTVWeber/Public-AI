WAIT_MIN=30
WAIT_MAX_RUNNING=120
WAIT_MAX_IDLE=300
WAIT_STEP=30
DRAFT_MIN=300
DRAFT_MAX_RUNNING=900
DRAFT_MAX_IDLE=3600
DRAFT_STEP=300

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

is_draft() {
  jq -e '.snapshot.draft == true' <<<"$1" >/dev/null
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
  local prev=$1 min=$WAIT_MIN step=$WAIT_STEP running=$WAIT_MAX_RUNNING cap=$WAIT_MAX_IDLE
  if is_draft "$2"; then
    min=$DRAFT_MIN step=$DRAFT_STEP running=$DRAFT_MAX_RUNNING cap=$DRAFT_MAX_IDLE
  fi
  if changed_since_last "$2" || [ "$prev" -le 0 ]; then
    printf '%s' "$min"
    return 0
  fi
  ! pipeline_active "$2" || cap=$running
  prev=$((prev + step))
  [ "$prev" -le "$cap" ] || prev=$cap
  [ "$prev" -ge "$min" ] || prev=$min
  printf '%s' "$prev"
}

save_wait() {
  printf '%s\n' "$2" >"$(wait_file "$1")"
}
