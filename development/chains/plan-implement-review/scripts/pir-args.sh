#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
defaults="$here/plan-implement-review_defaults.sh"

usage() {
  cat >&2 <<'USAGE'
Usage: pir-args.sh [--default PHASES] "<argstring>"
  Parses a plan-implement-review argument string into JSON on stdout:
  {phases[],ticket,plan_builder,no_plan,implementer,fix_comments,max_rounds,max_rounds_explicit,criteria_count,window,cadence,max_time,forever_requested,task}
Tokens:
  phases=<list|alias>   comma list of align,ticket,plan,implement,review,verify,watch,deploy,monitor
                        (contiguous, in order; ticket optional between align and plan)
                        or an alias. verify is inserted after
                        review when the list includes watch and lacks verify.
                        apirv and pirv list verify themselves. Ranges that end at
                        review do not insert
                        Order is verify then watch; watch may start while verify runs
                        (orchestrator overlap, not a phase-order change). Merge waits for verify
  ticket=X implementer=X plan-builder=X fix-comments=simple|yes|no max-rounds=N
  criteria-count=N  item count of the incoming criteria list; sets max_rounds from
                    plan-implement-review_defaults.sh unless max-rounds= is set
  window=<n>s|m|h|d cadence=<n>s|m|h|d   monitor phase window and tick spacing (null when absent)
  max-time=<n>s|m|h|d   end time of the watch and deploy loops (null when absent; defaults in rules/loop-limits.md)
  forever               window=forever or max-time=forever parses, sets forever_requested true. Honored
                        only after a second explicit confirmation (orchestrator; rules/loop-limits.md)
  no-plan               skip the plan phase (checklist in the implementer prompt)
  plan-only | implement-only | review-only | verify-only   same as phases=plan | implement | review | verify
  anything else         joins the task text
Aliases: a align | t ticket | ap align-plan | apir | apirv | apirw | apirvw | apirvwdm
         atpir | atpirw | atpirvw | atpirwdm | atpirvwdm (align, ticket, then the rest)
         d deploy | m monitor | pi plan-implement | ir implement-review | rw review-watch
         pir | pirv | pirw | pirvw | pirvwdm | irw | verify | vw
--default PHASES  phases when none given (default: plan,implement,review,verify,watch)
Exit: 0 ok, 2 usage / unknown phase / bad value
USAGE
}

die() { echo "pir-args: $*" >&2; exit 2; }

ALL="plan,implement,review,verify,watch"

alias_phases() {
  case "$1" in
    a) echo "align" ;;
    t) echo "ticket" ;;
    atpir) echo "align,ticket,plan,implement,review" ;;
    atpirw|atpirvw) echo "align,ticket,$ALL" ;;
    atpirwdm|atpirvwdm) echo "align,ticket,$ALL,deploy,monitor" ;;
    ap|align-plan) echo "align,plan" ;;
    apir|align-plan-implement-review) echo "align,plan,implement,review" ;;
    apirv) echo "align,plan,implement,review,verify" ;;
    apirw|apirvw|align-plan-implement-review-watch) echo "align,$ALL" ;;
    d) echo "deploy" ;;
    m) echo "monitor" ;;
    apirvwdm|align-plan-implement-review-watch-deploy-monitor) echo "align,$ALL,deploy,monitor" ;;
    pi|plan-implement) echo "plan,implement" ;;
    ir|implement-review) echo "implement,review" ;;
    rw|review-watch) echo "review,watch" ;;
    pir|plan-implement-review) echo "plan,implement,review" ;;
    pirv) echo "plan,implement,review,verify" ;;
    irw|implement-review-watch) echo "implement,review,watch" ;;
    pirw|pirvw|plan-implement-review-watch) echo "$ALL" ;;
    pirvwdm) echo "$ALL,deploy,monitor" ;;
    verify) echo "verify" ;;
    vw) echo "verify,watch" ;;
    *) echo "$1" ;;
  esac
}

phase_index() {
  case "$1" in
    align) echo 0 ;;
    ticket) echo 1 ;;
    plan) echo 2 ;;
    implement) echo 3 ;;
    review) echo 4 ;;
    verify) echo 5 ;;
    watch) echo 6 ;;
    deploy) echo 7 ;;
    monitor) echo 8 ;;
    *) return 1 ;;
  esac
}

insert_verify() {
  local list="$1" out="" p
  needs_verify "$list" || { echo "$list"; return 0; }
  local IFS=,
  for p in $list; do
    out="${out:+$out,}$p"
    [[ "$p" == review ]] && out="$out,verify"
  done
  echo "$out"
}

needs_verify() {
  case ",$1," in
    *,verify,*) return 1 ;;
  esac
  case ",$1," in
    *,review,*) ;;
    *) return 1 ;;
  esac
  case ",$1," in
    *,watch,*) return 0 ;;
  esac
  return 1
}

validate_phases() {
  local list="$1" prev=-1 idx p
  [[ -n "$list" ]] || die "empty phases"
  local IFS=,
  for p in $list; do
    idx="$(phase_index "$p")" || die "unknown phase: $p"
    if (( prev >= 0 && idx != prev + 1 && ! (prev == 0 && idx == 2) )); then
      die "phases must be contiguous and in order: $list"
    fi
    prev=$idx
  done
}

valid_duration() { [[ "$2" =~ ^[1-9][0-9]*[smhd]$ ]] || die "bad $1: $2"; }
valid_limit() { [[ "$2" == forever ]] || valid_duration "$1" "$2"; }

default_phases="$ALL"
while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --default) [[ $# -ge 2 ]] || { usage; exit 2; }; default_phases="$2"; shift 2 ;;
    --) shift; break ;;
    *) break ;;
  esac
done
[[ $# -le 1 ]] || { usage; exit 2; }
argstring="${1:-}"

phases=""
ticket=""
plan_builder="self"
no_plan=false
implementer=""
fix_comments=simple
max_rounds=""
max_rounds_explicit=false
criteria_count=""
window=""
cadence=""
max_time=""
task=""

read -r -a toks <<<"$argstring" || true
for tok in ${toks[@]+"${toks[@]}"}; do
  case "$tok" in
    phases=*) phases="$(alias_phases "${tok#phases=}")" ;;
    ticket=*) ticket="${tok#ticket=}" ;;
    plan-builder=*) plan_builder="${tok#plan-builder=}" ;;
    implementer=*) implementer="${tok#implementer=}" ;;
    fix-comments=*)
      case "${tok#fix-comments=}" in
        simple) fix_comments=simple ;;
        yes|true|1|on) fix_comments=yes ;;
        no|false|0|off) fix_comments=no ;;
        *) die "bad fix-comments value: ${tok#fix-comments=}" ;;
      esac ;;
    max-rounds=*)
      max_rounds="${tok#max-rounds=}"
      max_rounds_explicit=true
      [[ "$max_rounds" =~ ^[1-9][0-9]*$ ]] || die "bad max-rounds: $max_rounds" ;;
    criteria-count=*)
      criteria_count="${tok#criteria-count=}"
      [[ "$criteria_count" =~ ^[0-9]+$ ]] || die "bad criteria-count: $criteria_count" ;;
    window=*) window="${tok#window=}"; valid_limit window "$window" ;;
    max-time=*) max_time="${tok#max-time=}"; valid_limit max-time "$max_time" ;;
    cadence=*) cadence="${tok#cadence=}"; valid_duration cadence "$cadence" ;;
    no-plan) no_plan=true ;;
    plan-only) phases="plan" ;;
    implement-only) phases="implement" ;;
    review-only) phases="review" ;;
    verify-only) phases="verify" ;;
    *) task="${task:+$task }$tok" ;;
  esac
done

[[ -n "$phases" ]] || phases="$(alias_phases "$default_phases")"
phases="$(insert_verify "$phases")"
validate_phases "$phases"
if [[ ( -n "$window" || -n "$cadence" ) && ",$phases," != *,monitor,* ]]; then
  die "window= and cadence= need the monitor phase"
fi
if [[ -n "$max_time" && ",$phases," != *,watch,* && ",$phases," != *,deploy,* ]]; then
  die "max-time= needs the watch or deploy phase"
fi
forever_requested=false
[[ "$window" == forever || "$max_time" == forever ]] && forever_requested=true
if [[ "$max_rounds_explicit" != true ]]; then
  if [[ -n "$criteria_count" ]]; then
    max_rounds="$("$defaults" --max-rounds --count "$criteria_count")"
  else
    max_rounds="$("$defaults" --max-rounds)"
  fi
fi

jq -n \
  --arg phases "$phases" \
  --arg ticket "$ticket" \
  --arg plan_builder "$plan_builder" \
  --argjson no_plan "$no_plan" \
  --arg implementer "$implementer" \
  --arg fix_comments "$fix_comments" \
  --argjson max_rounds "$max_rounds" \
  --argjson max_rounds_explicit "$max_rounds_explicit" \
  --arg criteria_count "$criteria_count" \
  --arg window "$window" \
  --arg cadence "$cadence" \
  --arg max_time "$max_time" \
  --argjson forever_requested "$forever_requested" \
  --arg task "$task" \
  '{
    phases: ($phases | split(",")),
    ticket: (if $ticket == "" then null else $ticket end),
    plan_builder: $plan_builder,
    no_plan: $no_plan,
    implementer: (if $implementer == "" then null else $implementer end),
    fix_comments: $fix_comments,
    max_rounds: $max_rounds,
    max_rounds_explicit: $max_rounds_explicit,
    criteria_count: (if $criteria_count == "" then null else ($criteria_count | tonumber) end),
    window: (if $window == "" then null else $window end),
    cadence: (if $cadence == "" then null else $cadence end),
    max_time: (if $max_time == "" then null else $max_time end),
    forever_requested: $forever_requested,
    task: $task
  }'
