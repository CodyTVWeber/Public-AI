#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
here_real=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
forge=$(cd "$here_real/../../../shared/forge/scripts" && pwd)
. "$forge/lib-forge.sh"
. "$here/lib-mr-wait.sh"

usage() {
  cat <<'USAGE'
usage: watch-loop.sh <number | --stack-from <branch>> [--max-time T] [--once] [--reset] [--exit-on pipeline-terminal|human-comment] [--min S] [--max-running S] [--max-idle S] [--step S]
       [--draft-min S] [--draft-max-running S] [--draft-max-idle S] [--draft-step S]
The whole watch loop in one process; agents never write one. Run it from the repo clone, in the background.
Each pass runs mr-watch.sh per PR/MR (first pass per PR/MR with --reset, so open threads and notes are reported),
then sleeps the smallest next_wait_s. --stack-from re-discovers the open stack each pass (stack-discover.sh), so
new PRs/MRs join; a number watches that one. It exits on a change only when --exit-on names it.
stdout, one JSON line per event:
  {event: "change", number, first, done, actions[], changes[], next_wait_s}   actions non-empty, or the PR/MR is done
  {event: "wait", next_wait_s, warning?}                                     --once: sleep this long, run again; warning: a tick was skipped (transient forge error)
  {event: "advance", from, to}                                               --stack-from root merged: now watching the open MR above it (matched by base branch, or by the merged head being its ancestor)
  {event: "end", reason: "all_done" | "max_time" | "once"}
  {event: "error", message}                                                  then exit non-zero
--max-time: <n>[s|m|h|d] or seconds (default 8h); the loop always ends. --once: one pass, no sleeping, for hosts that
can only wake on process exit; it keeps the snapshot between calls, so pass --reset on the first call of a (re)start.
--exit-on pipeline-terminal: after a pass, if any watched PR/MR pipeline is success, failed, canceled, or skipped (already so on the first pass
too), emit {event: "exit", reason: "pipeline_terminal", number, pipeline} and exit 0, so a host that wakes on process exit sees the end.
Running, pending, manual, and none keep looping. Restart without it once the pipeline has ended.
--exit-on human-comment: after a pass with a new human thread note, reopened thread, or general note, emit
{event: "exit", reason: "human_comment", number, notes[]} and exit 0. Loop mode then keeps the snapshot, so only newer
comments wake the host: pass --reset on the first start, never on a restart.
--exit-on takes a comma list or repeats. Default off: without it the loop never exits on a change.
--reset: first pass per PR/MR starts over (default in loop mode, off with --once or --exit-on human-comment). --min, --max-running, --max-idle, --step, and --draft-*: passed to mr-watch.sh.
Transient forge errors (connection reset or refused, timeout, TLS, 5xx, 429) are retried 3 times inside each forge call
(5, 15, 45 s; PIR_RETRY_SLEEPS overrides). A call still failing skips that tick: a wait event with a warning, and the loop
goes on. After PIR_WATCH_MAX_FAILS (default 3) consecutive skipped passes it ends with an error and exit 1.
exit: 0 ended (all done, max-time, once, pipeline-terminal, human-comment), 1 forge unreachable for N passes, 2 usage, 3 precondition (not a repo, no CLI, not authenticated, nothing found)
USAGE
}

main() {
  parse_args "$@"
  forge_init
  forge_need_cli
  START=$(date +%s)
  KNOWN=""
  STARTED=" "
  FINISHED=" "
  [ -z "$RESET_FIRST" ] || streak_set 0
  loop
}

streak_file() {
  printf '%s/loop-fails' "${PIR_WATCH_DIR:-$(git rev-parse --git-dir)/pir-watch}"
}

streak_set() {
  mkdir -p "$(dirname "$(streak_file)")"
  printf '%s' "$1" >"$(streak_file)"
}

parse_args() {
  NUMBER="" STACK_FROM="" MAX_TIME=28800 ONCE=0 RESET_FIRST="" EXIT_ON=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --once) ONCE=1 ;;
      --reset) RESET_FIRST=1 ;;
      --exit-on) need_value "$@"; check_exit_on "$2"; EXIT_ON="$EXIT_ON,$2"; shift ;;
      --stack-from) need_value "$@"; STACK_FROM=$2; shift ;;
      --max-time) need_value "$@"; MAX_TIME=$(to_seconds "$2"); shift ;;
      --min) need_value "$@"; check_seconds --min "$2"; WAIT_MIN=$2; shift ;;
      --max-running) need_value "$@"; check_seconds --max-running "$2"; WAIT_MAX_RUNNING=$2; shift ;;
      --max-idle) need_value "$@"; check_seconds --max-idle "$2"; WAIT_MAX_IDLE=$2; shift ;;
      --step) need_value "$@"; check_seconds --step "$2"; WAIT_STEP=$2; shift ;;
      --draft-min) need_value "$@"; check_seconds --draft-min "$2"; DRAFT_MIN=$2; shift ;;
      --draft-max-running) need_value "$@"; check_seconds --draft-max-running "$2"; DRAFT_MAX_RUNNING=$2; shift ;;
      --draft-max-idle) need_value "$@"; check_seconds --draft-max-idle "$2"; DRAFT_MAX_IDLE=$2; shift ;;
      --draft-step) need_value "$@"; check_seconds --draft-step "$2"; DRAFT_STEP=$2; shift ;;
      -*) usage >&2; exit 2 ;;
      *[!0-9]*) usage >&2; exit 2 ;;
      *) NUMBER=$1 ;;
    esac
    shift
  done
  [ -n "$RESET_FIRST" ] || [ "$ONCE" -eq 1 ] || exits_on human-comment || RESET_FIRST=1
  [ -n "$NUMBER" ] || [ -n "$STACK_FROM" ] || { usage >&2; exit 2; }
  [ -z "$NUMBER" ] || [ -z "$STACK_FROM" ] || { usage >&2; exit 2; }
}

need_value() {
  [ "$#" -ge 2 ] || { usage >&2; exit 2; }
}

check_exit_on() {
  local event
  [ -n "$1" ] || { usage >&2; exit 2; }
  for event in ${1//,/ }; do
    case "$event" in pipeline-terminal | human-comment) ;; *) usage >&2; exit 2 ;; esac
  done
}

exits_on() {
  case ",$EXIT_ON," in *",$1,"*) return 0 ;; esac
  return 1
}

to_seconds() {
  local n=${1%[smhd]} unit=${1#"${1%[smhd]}"}
  check_seconds --max-time "$n"
  case "$unit" in
    m) printf '%s' $((n * 60)) ;;
    h) printf '%s' $((n * 3600)) ;;
    d) printf '%s' $((n * 86400)) ;;
    *) printf '%s' "$n" ;;
  esac
}

loop() {
  local remaining pause
  while true; do
    pass
    exit_on_event
    [ "$ONCE" -eq 0 ] || { emit_wait; end_loop once; return 0; }
    [ -z "$WARNING" ] || emit_wait
    [ "$ACTIVE" -gt 0 ] || { end_loop all_done; return 0; }
    remaining=$((START + MAX_TIME - $(date +%s)))
    [ "$remaining" -gt 0 ] || { end_loop max_time; return 0; }
    pause=$WAIT
    [ "$pause" -le "$remaining" ] || pause=$remaining
    sleep "$pause"
  done
}

exit_on_event() {
  [ -z "$COMMENT_N" ] || {
    jq -nc --argjson n "$COMMENT_N" --argjson c "$COMMENT_NOTES" '{event: "exit", reason: "human_comment", number: $n, notes: $c}'
    exit 0
  }
  [ -z "$TERMINAL_N" ] || {
    jq -nc --argjson n "$TERMINAL_N" --arg p "$TERMINAL_STATE" '{event: "exit", reason: "pipeline_terminal", number: $n, pipeline: $p}'
    exit 0
  }
  return 0
}

note_comment() {
  local notes
  exits_on human-comment && [ -z "$COMMENT_N" ] || return 0
  notes=$(jq -c '[.changes[] | select(.kind | IN("threads", "thread_reopened", "general_notes")) | .detail[]]' <<<"$2")
  [ "$notes" = "[]" ] || COMMENT_N=$1 COMMENT_NOTES=$notes
}

note_terminal() {
  local st
  exits_on pipeline-terminal && [ -z "$TERMINAL_N" ] || return 0
  st=$(jq -r '.snapshot.pipeline.status // empty' <<<"$2")
  case "$st" in success | failed | canceled | skipped) TERMINAL_N=$1 TERMINAL_STATE=$st ;; esac
}

pass() {
  local n
  WAIT="" ACTIVE=0 SKIPPED=0 WARNING="" TERMINAL_N="" TERMINAL_STATE="" COMMENT_N="" COMMENT_NOTES=""
  resolve_numbers
  while IFS= read -r n; do
    [ -n "$n" ] || continue
    case "$FINISHED" in *" $n "*) continue ;; esac
    tick_one "$n"
  done <<<"$KNOWN"
  [ -n "$WAIT" ] || WAIT=$WAIT_MIN
  settle_streak
}

settle_streak() {
  local streak=0
  if [ "$SKIPPED" -eq 0 ]; then
    [ ! -f "$(streak_file)" ] || streak_set 0
    return 0
  fi
  [ ! -f "$(streak_file)" ] || streak=$(cat "$(streak_file)")
  streak=$((streak + 1))
  streak_set "$streak"
  [ "$streak" -lt "${PIR_WATCH_MAX_FAILS:-3}" ] || fail 1 "forge unreachable for $streak consecutive passes: $WARNING"
  ACTIVE=$((ACTIVE + 1))
}

skip_tick() {
  SKIPPED=$((SKIPPED + 1))
  WARNING="$1: $(tr '\n' ' ' <<<"$2" | cut -c1-300)"
}

resolve_numbers() {
  local found n
  if [ -n "$NUMBER" ]; then
    remember "$NUMBER"
    return 0
  fi
  found=$("$forge/stack-discover.sh" "$STACK_FROM" 2>&1) || advance_root "$found" || true
  if [ -n "${ADVANCED:-}" ]; then
    ADVANCED=""
    found=$("$forge/stack-discover.sh" "$STACK_FROM" 2>&1) || true
  fi
  if jq -e .stack >/dev/null 2>&1 <<<"$found"; then
    while IFS= read -r n; do remember "$n"; done < <(jq -r '.stack[].number' <<<"$found")
  else
    if [ -z "$KNOWN" ]; then
      forge_transient "$found" || fail 3 "$found"
      skip_tick "stack-discover.sh skipped" "$found"
    fi
  fi
}

advance_root() {
  local merged sha base cand n b
  [ -z "$KNOWN" ] || return 1
  case "$1" in *"no open PR/MR for"*) ;; *) return 1 ;; esac
  merged=$(forge_merged_for_branch "$STACK_FROM" 2>/dev/null) || return 1
  [ -n "$merged" ] || return 1
  sha=$(jq -r .sha <<<"$merged")
  git fetch -q origin 2>/dev/null || true
  while IFS=$'\t' read -r n b base; do
    [ -n "$n" ] || continue
    if [ "$base" = "$STACK_FROM" ] || git merge-base --is-ancestor "$sha" "origin/$b" 2>/dev/null; then
      jq -nc --argjson f "$(jq .number <<<"$merged")" --argjson t "$n" '{event: "advance", from: $f, to: $t}'
      STACK_FROM=$b ADVANCED=1
      return 0
    fi
  done < <(forge_list_open | jq -r 'sort_by(.number) | .[] | [.number, .branch, .base] | @tsv')
  return 1
}

remember() {
  [ -n "$1" ] || return 0
  case "
$KNOWN
" in *"
$1
"*) return 0 ;; esac
  KNOWN="${KNOWN:+$KNOWN
}$1"
}

tick_one() {
  local n=$1 out rc=0 reset=""
  case "$STARTED" in *" $n "*) ;; *) [ -z "$RESET_FIRST" ] || reset=--reset ;; esac
  out=$("$here/mr-watch.sh" "$n" ${reset:+"$reset"} --min "$WAIT_MIN" --max-running "$WAIT_MAX_RUNNING" --max-idle "$WAIT_MAX_IDLE" --step "$WAIT_STEP" \
    --draft-min "$DRAFT_MIN" --draft-max-running "$DRAFT_MAX_RUNNING" --draft-max-idle "$DRAFT_MAX_IDLE" --draft-step "$DRAFT_STEP" 2>&1 </dev/null) || rc=$?
  if [ "$rc" -ne 0 ]; then
    forge_transient "$out" || fail "$rc" "mr-watch.sh $n failed: $out"
    skip_tick "mr-watch.sh $n skipped" "$out"
    return 0
  fi
  jq -e . >/dev/null 2>&1 <<<"$out" || fail 3 "mr-watch.sh $n returned non-JSON: $out"
  STARTED="$STARTED$n "
  emit_change "$n" "$out"
  note_comment "$n" "$out"
  note_terminal "$n" "$out"
  settle "$n" "$out"
}

settle() {
  if jq -e .done >/dev/null <<<"$2"; then
    FINISHED="$FINISHED$1 "
    return 0
  fi
  ACTIVE=$((ACTIVE + 1))
  local w
  w=$(jq -r .next_wait_s <<<"$2")
  if [ -z "$WAIT" ] || [ "$w" -lt "$WAIT" ]; then WAIT=$w; fi
}

emit_change() {
  jq -e '(.actions | length) > 0 or .done' >/dev/null <<<"$2" || return 0
  jq -c --argjson n "$1" '{event: "change", number: $n, first, done, actions, changes, next_wait_s}' <<<"$2"
}

emit_wait() {
  jq -nc --argjson w "$WAIT" --arg warn "$WARNING" '{event: "wait", next_wait_s: $w} + (if $warn == "" then {} else {warning: $warn} end)'
}

end_loop() {
  jq -nc --arg r "$1" '{event: "end", reason: $r}'
}

fail() {
  jq -nc --arg m "$2" '{event: "error", message: $m}'
  printf '%s\n' "$2" >&2
  exit "$1"
}

main "$@"
