#!/usr/bin/env bash
set -uo pipefail
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
args="$root/development/chains/scripts/chains_args.sh"
pass=0
fail=0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/eq.sh"

skill_file() {
  local name="$1"
  find "$root/development" -path "*/$name/SKILL.md" | head -1
}

stage_names() {
  awk '/^- \[/{gsub(/^- \[/,""); gsub(/\].*/,""); print}' "$1" | paste -sd, -
}

sequencer_stages() {
  printf '%s' "$1" | tr ',' '\n' | grep -vx post-merge-monitor | paste -sd, -
}

phases_of() {
  "$args" "x phases=$1" | jq -r '.phases | join(",")'
}

has_slash() {
  grep -q "/$1" "$2" && echo 1 || echo 0
}

pin_chain() {
  local name="$1" want="$2" file stages
  file="$(skill_file "$name")"
  eq "$name skill exists" "$([ -n "$file" ] && echo yes)" yes
  [ -n "$file" ] || return 0
  stages="$(stage_names "$file")"
  eq "$name stages" "$(sequencer_stages "$stages")" "$want"
  eq "$name slash token" "$(has_slash "$name" "$file")" 1
  eq "$name args alias" "$(phases_of "$name")" "$want"
}

pin_chain pir "plan,implement,review"
pin_chain pirw "plan,implement,review,watch"
pin_chain pi "plan,implement"
pin_chain ir "implement,review"
pin_chain irw "implement,review,watch"
pin_chain rw "review,watch"
pin_chain vw "verify,watch"
pin_chain plan-implement-review "plan,implement,review"
pin_chain pirvw "plan,implement,review,verify,watch"
pin_chain pirvwdm "plan,implement,review,verify,watch,deploy,monitor"
pin_chain apir "align,plan,implement,review"
pin_chain apirw "align,plan,implement,review,watch"
pin_chain apirvw "align,plan,implement,review,verify,watch"
pin_chain apirvwdm "align,plan,implement,review,verify,watch,deploy,monitor"
pin_chain rapir "request,align,plan,implement,review"
pin_chain rapirw "request,align,plan,implement,review,watch"
pin_chain rapirvw "request,align,plan,implement,review,verify,watch"
pin_chain rapirwdm "request,align,plan,implement,review,watch,deploy,monitor"
pin_chain rapirvwdm "request,align,plan,implement,review,verify,watch,deploy,monitor"

eq "apirvwdm lists post-merge-monitor" "$(stage_names "$(skill_file apirvwdm)")" "align,plan,implement,review,verify,watch,deploy,monitor,post-merge-monitor"
eq "align-to-monitor skill exists" "$([ -f "$root/development/chains/align-to-monitor/SKILL.md" ] && echo yes)" yes
eq "align-to-monitor slash token" "$(has_slash align-to-monitor "$root/development/chains/align-to-monitor/SKILL.md")" 1
eq "align-to-monitor loads apirvwdm" "$(grep -q apirvwdm "$root/development/chains/align-to-monitor/SKILL.md" && echo 1 || echo 0)" 1

eq "default empty args stop at watch" "$("$args" "" | jq -r '.phases | join(",")')" "plan,implement,review,verify,watch"
eq "full chain alias" "$(phases_of rapirvwdm)" "request,align,plan,implement,review,verify,watch,deploy,monitor"
eq "request-present default" "$(phases_of apirvwdm)" "align,plan,implement,review,verify,watch,deploy,monitor"
eq "old pir-args wrapper" "$("$root/development/chains/scripts/pir-args.sh" "x phases=pir" | jq -r '.phases | join(",")')" "plan,implement,review"
eq "old pir-state wrapper help" "$("$root/development/chains/scripts/pir-state.sh" --help >/dev/null 2>&1 && echo yes)" yes
eq "old defaults wrapper" "$("$root/development/chains/scripts/plan-implement-review_defaults.sh" --max-rounds)" "$("$root/development/chains/scripts/chains_defaults.sh" --max-rounds)"
eq "window without monitor rc" "$("$args" "x window=2h" >/dev/null 2>&1; echo $?)" 2
eq "max-time watch" "$("$args" "x phases=watch max-time=4h" | jq -r .max_time)" "4h"
eq "forever flagged" "$("$args" "x phases=watch max-time=forever" | jq -r .forever_requested)" true

pin_script() {
  local path="$1"
  eq "script $path" "$([ -x "$root/$path" ] && echo yes)" yes
}

pin_script development/chains/scripts/chains_args.sh
pin_script development/chains/scripts/chains_state.sh
pin_script development/chains/scripts/chains_defaults.sh
pin_script development/build/implement/scripts/run-implementer.sh
pin_script development/build/implement/scripts/implement_commit-msg.sh
pin_script development/review/review/scripts/verdict.sh
pin_script development/review/review/scripts/regression-gate.sh
pin_script development/ship/watch/scripts/watch-loop.sh
pin_script development/ship/watch/scripts/mr-watch.sh
pin_script development/ship/watch/scripts/stack-after-squash.sh
pin_script development/shared/forge/scripts/fresh-branch.sh
pin_script development/shared/forge/scripts/pr-find.sh
pin_script development/shared/forge/scripts/integrate-plan.sh
pin_script development/shared/forge/scripts/stack-discover.sh
pin_script development/shared/scripts/tracker-comment.sh

eq "pir folder has no scripts" "$(find "$root/development/chains/plan-implement-review" -name '*.sh' | wc -l | tr -d ' ')" 0
eq "chain folders have no scripts" "$(find "$root/development/chains" -mindepth 2 -name '*.sh' ! -path '*/scripts/*' | wc -l | tr -d ' ')" 0

pin_step() {
  local name="$1" file
  file="$(skill_file "$name")"
  eq "$name skill exists" "$([ -n "$file" ] && echo yes)" yes
  [ -n "$file" ] || return 0
  eq "$name slash token" "$(has_slash "$name" "$file")" 1
}

pin_step request
pin_step align
pin_step plan
pin_step implement
pin_step review
pin_step verify
pin_step watch
pin_step deploy
pin_step monitor

verdict="$root/development/review/review/scripts/verdict.sh"
eq "verdict wait at round 0" "$("$verdict" --round 0 --max 3 --blocking 0 | jq -r .next)" wait
eq "verdict approve routes to gate" "$("$verdict" --round 1 --max 3 --blocking 0 | jq -r .next)" gate
eq "verdict findings route to fix" "$("$verdict" --round 1 --max 3 --blocking 1 | jq -r .next)" fix
eq "verdict cap routes to hand_off" "$("$verdict" --round 3 --max 3 --blocking 1 | jq -r .next)" hand_off
eq "verdict gate pass routes to done" "$("$verdict" --round 1 --max 3 --blocking 0 --phase gate --regression passed | jq -r .next)" done
eq "verdict gate fail routes to fix" "$("$verdict" --round 1 --max 3 --blocking 0 --phase gate --regression failed | jq -r .next)" fix
eq "verdict verify pass routes to done" "$("$verdict" --round 0 --max 3 --blocking 0 --phase verify | jq -r .next)" done
eq "verdict verify fail routes to fix" "$("$verdict" --round 0 --max 3 --blocking 1 --phase verify | jq -r .next)" fix

echo "chains_use-cases.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
