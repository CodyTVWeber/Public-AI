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

previous_wait() {
  local file
  file=$(wait_file "$1")
  if [ -f "$file" ]; then tr -d '[:space:]' <"$file"; else printf '0'; fi
}

next_wait_s() {
  local prev=$1 min=$WAIT_MIN step=$WAIT_STEP running=$WAIT_MAX_RUNNING cap=$WAIT_MAX_IDLE draft changed active
  read -r draft changed active < <(jq -r '[(.snapshot.draft == true), (.first or (.changes | length) > 0),
    (.snapshot.pipeline.status | IN("running", "pending"))] | map(tostring) | join(" ")' <<<"$2")
  if [ "$draft" = true ]; then
    min=$DRAFT_MIN step=$DRAFT_STEP running=$DRAFT_MAX_RUNNING cap=$DRAFT_MAX_IDLE
  fi
  if [ "$changed" = true ] || [ "$prev" -le 0 ]; then
    printf '%s' "$min"
    return 0
  fi
  [ "$active" != true ] || cap=$running
  prev=$((prev + step))
  [ "$prev" -le "$cap" ] || prev=$cap
  [ "$prev" -ge "$min" ] || prev=$min
  printf '%s' "$prev"
}

save_wait() {
  printf '%s\n' "$2" >"$(wait_file "$1")"
}
