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
  local file prev
  file=$(wait_file "$1")
  if [ -f "$file" ]; then
    prev=$(<"$file")
    printf '%s' "${prev//[[:space:]]/}"
  else
    printf '0'
  fi
}

WAIT_JQ='
  def next_wait($prev; $w):
    (if .snapshot.draft == true then {min: $w.dmin, step: $w.dstep, run: $w.drun, cap: $w.dcap}
     else {min: $w.min, step: $w.step, run: $w.run, cap: $w.cap} end) as $k
    | if .first or (.changes | length) > 0 or $prev <= 0 then $k.min
      else (if (.snapshot.pipeline.status | IN("running", "pending")) then $k.run else $k.cap end) as $cap
        | ([$prev + $k.step, $cap] | min) as $x | [$x, $k.min] | max end;'

wait_params() {
  printf '{"min":%s,"step":%s,"run":%s,"cap":%s,"dmin":%s,"dstep":%s,"drun":%s,"dcap":%s}' \
    "$WAIT_MIN" "$WAIT_STEP" "$WAIT_MAX_RUNNING" "$WAIT_MAX_IDLE" "$DRAFT_MIN" "$DRAFT_STEP" "$DRAFT_MAX_RUNNING" "$DRAFT_MAX_IDLE"
}

save_wait() {
  printf '%s\n' "$2" >"$(wait_file "$1")"
}
