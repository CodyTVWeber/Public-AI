#!/usr/bin/env bash
set -uo pipefail
S="$(cd "$(dirname "$0")/.." && pwd)/pir-args.sh"
D="$(cd "$(dirname "$0")/.." && pwd)/plan-implement-review_defaults.sh"
pass=0
fail=0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/eq.sh"
run() { out="$("$S" "$@" 2>/dev/null)"; rc=$?; }
field() { jq -c "$1" <<<"$out"; }

run ""
eq "empty rc" "$rc" 0
eq "default phases" "$(field .phases)" '["plan","implement","review","verify","watch"]'
eq "default max" "$(field .max_rounds)" "$("$D" --max-rounds)"
eq "default explicit false" "$(field .max_rounds_explicit)" false
eq "default criteria_count" "$(field .criteria_count)" null
eq "default request" "$(field .request)" null
eq "default task" "$(field .task)" '""'
eq "default fix_comments" "$(field .fix_comments)" '"simple"'

run "add a retry to the client phases=ir request=tkt_7 no-plan implementer=cheap-model fix-comments=yes max-rounds=2"
eq "full rc" "$rc" 0
eq "alias phases" "$(field .phases)" '["implement","review"]'
eq "request id" "$(field .request)" '"tkt_7"'
eq "no_plan" "$(field .no_plan)" true
eq "implementer" "$(field .implementer)" '"cheap-model"'
eq "fix_comments" "$(field .fix_comments)" '"yes"'
eq "max_rounds" "$(field .max_rounds)" 2
eq "max explicit" "$(field .max_rounds_explicit)" true
eq "task" "$(field .task)" '"add a retry to the client"'

run "x criteria-count=6"
eq "count 6 max" "$(field .max_rounds)" "$("$D" --max-rounds --count 6)"
eq "count 6 large off" "$(field .max_rounds_explicit)" false
eq "count 6 value" "$(field .criteria_count)" 6
run "x criteria-count=7"
eq "count 7 max" "$(field .max_rounds)" "$("$D" --max-rounds --count 7)"
eq "count 7 value" "$(field .criteria_count)" 7
run "x criteria-count=9 max-rounds=2"
eq "explicit beats count" "$(field .max_rounds)" 2
eq "explicit with count" "$(field .max_rounds_explicit)" true
run "x criteria-count=abc"
eq "bad count rc" "$rc" 2

for pair in "pi:plan,implement" "plan-implement:plan,implement" "implement-review:implement,review" \
  "vw:verify,watch" "rw:review,watch" "review-watch:review,watch" "pir:plan,implement,review" \
  "pirv:plan,implement,review,verify" "plan-implement-review:plan,implement,review" \
  "irw:implement,review,watch" "implement-review-watch:implement,review,watch" \
  "pirw:plan,implement,review,watch" "pirvw:plan,implement,review,verify,watch" \
  "pirvwdm:plan,implement,review,verify,watch,deploy,monitor" \
  "plan-implement-review-watch:plan,implement,review,watch"; do
  run "x phases=${pair%%:*}"
  eq "alias ${pair%%:*}" "$(jq -r '.phases | join(",")' <<<"$out")" "${pair#*:}"
done

for pair in "a:align" "ap:align,plan" "align-plan:align,plan" "apir:align,plan,implement,review" \
  "apirv:align,plan,implement,review,verify" \
  "align-plan-implement-review:align,plan,implement,review" \
  "apirw:align,plan,implement,review,watch" \
  "apirvw:align,plan,implement,review,verify,watch" \
  "align-plan-implement-review-watch:align,plan,implement,review,watch" "align,plan,implement:align,plan,implement"; do
  run "x phases=${pair%%:*}"
  eq "align alias ${pair%%:*}" "$(jq -r '.phases | join(",")' <<<"$out")" "${pair#*:}"
done
run "tidy the template gallery phases=a"
eq "align-only task" "$(field .task)" '"tidy the template gallery"'
run "x phases=align,implement"
eq "align skip plan" "$(field .phases)" '["align","implement"]'
run "x phases=plan,align"
eq "align after plan" "$(field .phases)" '["plan","align"]'
run "x phases=watch,align"
eq "align after watch" "$(field .phases)" '["watch","align"]'
run ""
eq "default stays without align" "$(field .phases)" '["plan","implement","review","verify","watch"]'

for pair in "rapir:request,align,plan,implement,review" \
  "rapirw:request,align,plan,implement,review,watch" \
  "rapirvw:request,align,plan,implement,review,verify,watch" \
  "rapirwdm:request,align,plan,implement,review,watch,deploy,monitor" \
  "rapirvwdm:request,align,plan,implement,review,verify,watch,deploy,monitor" \
  "request,plan:request,plan" "align,request:align,request" "align,request,plan:align,request,plan"; do
  run "x phases=${pair%%:*}"
  eq "request alias ${pair%%:*}" "$(jq -r '.phases | join(",")' <<<"$out")" "${pair#*:}"
done
run "x phases=request,implement"
eq "request skips plan" "$(field .phases)" '["request","implement"]'
run "x phases=plan,request"
eq "request after plan" "$(field .phases)" '["plan","request"]'
run "x phases=apirw request=tkt_7"
eq "apirw keeps request phase out" "$(jq -r '.phases | join(",")' <<<"$out")" "align,plan,implement,review,watch"

run "x phases=m"
eq "monitor alone rc" "$rc" 0
eq "monitor alone" "$(field .phases)" '["monitor"]'
run "x phases=d"
eq "deploy alone" "$(field .phases)" '["deploy"]'
run "x phases=deploy"
eq "deploy long" "$(field .phases)" '["deploy"]'
run "x phases=monitor"
eq "monitor long" "$(field .phases)" '["monitor"]'
for pair in "apirvwdm:align,plan,implement,review,verify,watch,deploy,monitor" \
  "align-plan-implement-review-watch-deploy-monitor:align,plan,implement,review,watch,deploy,monitor" \
  "deploy,monitor:deploy,monitor" "watch,deploy,monitor:watch,deploy,monitor" \
  "review,watch,deploy,monitor:review,watch,deploy,monitor"; do
  run "x phases=${pair%%:*}"
  eq "monitor alias ${pair%%:*}" "$(jq -r '.phases | join(",")' <<<"$out")" "${pair#*:}"
done
run "x phases=plan,monitor"
eq "monitor skips phases" "$(field .phases)" '["plan","monitor"]'
run "x phases=review,monitor"
eq "monitor skips watch" "$(field .phases)" '["review","monitor"]'
run "x phases=watch,monitor"
eq "monitor skips deploy" "$(field .phases)" '["watch","monitor"]'
run "x phases=monitor,deploy"
eq "deploy after monitor" "$(field .phases)" '["monitor","deploy"]'
run "x phases=review,deploy"
eq "deploy skips watch" "$(field .phases)" '["review","deploy"]'
run "x phases=monitor,watch"
eq "monitor first" "$(field .phases)" '["monitor","watch"]'
run "x phases=apirwm"
eq "retired alias rc" "$rc" 2
run "x"
eq "default excludes monitor" "$(field .phases)" '["plan","implement","review","verify","watch"]'
run "ship it phases=apirvwdm window=2h cadence=5m"
eq "window" "$(field .window)" '"2h"'
eq "cadence" "$(field .cadence)" '"5m"'
eq "monitor task" "$(field .task)" '"ship it"'
run "x phases=monitor window=90s"
eq "window seconds" "$(field .window)" '"90s"'
run "x phases=monitor window=1d cadence=30m"
eq "window days" "$(field .window)" '"1d"'
run "x"
eq "window default null" "$(field .window)" null
eq "cadence default null" "$(field .cadence)" null
run "x window=2h"
eq "window without monitor rc" "$rc" 2
run "x cadence=5m"
eq "cadence without monitor rc" "$rc" 2
for bad in "window=1w" "window=h" "window=0m" "window=1.5h" "window=" "cadence=ten" "cadence=-5m"; do
  run "x phases=monitor $bad"
  eq "bad $bad rc" "$rc" 2
done

run "x phases=watch max-time=4h"
eq "max-time" "$(field .max_time)" '"4h"'
eq "forever false" "$(field .forever_requested)" false
run "x phases=deploy max-time=90m"
eq "max-time deploy" "$(field .max_time)" '"90m"'
run "x"
eq "max-time default null" "$(field .max_time)" null
eq "forever default false" "$(field .forever_requested)" false
run "x phases=watch max-time=forever"
eq "max-time forever parses" "$rc" 0
eq "max-time forever value" "$(field .max_time)" '"forever"'
eq "max-time forever flagged" "$(field .forever_requested)" true
run "x phases=monitor window=forever"
eq "window forever flagged" "$(field .forever_requested)" true
eq "window forever value" "$(field .window)" '"forever"'
run "x phases=monitor cadence=forever"
eq "cadence forever rc" "$rc" 2
run "x max-time=2h phases=review"
eq "max-time without watch or deploy rc" "$rc" 2
run "x phases=plan max-time=2h"
eq "max-time on plan rc" "$rc" 2
for bad in "max-time=1w" "max-time=0h" "max-time=" "max-time=Forever" "max-time=1.5h"; do
  run "x phases=watch $bad"
  eq "bad $bad rc" "$rc" 2
done

run "x phases=plan,implement"
eq "list" "$(field .phases)" '["plan","implement"]'
run "x phases=review"
eq "single" "$(field .phases)" '["review"]'
run "x plan-only"
eq "plan-only" "$(field .phases)" '["plan"]'
run "x review-only"
eq "review-only" "$(field .phases)" '["review"]'
run "x implement-only"
eq "implement-only" "$(field .phases)" '["implement"]'
run "x verify-only"
eq "verify-only" "$(field .phases)" '["verify"]'
run "x phases=verify"
eq "verify alone" "$(field .phases)" '["verify"]'
run "x phases=plan,implement,review"
eq "no insert at review" "$(field .phases)" '["plan","implement","review"]'
run "x phases=plan,implement,review,verify"
eq "no double insert" "$(field .phases)" '["plan","implement","review","verify"]'
run "x phases=plan,implement,verify,review"
eq "verify before review" "$(field .phases)" '["plan","implement","verify","review"]'
run "x fix-comments=no"
eq "fix-comments no" "$(field .fix_comments)" '"no"'
run "x fix-comments=simple"
eq "fix-comments simple" "$(field .fix_comments)" '"simple"'
run "x fix-comments=false"
eq "fix-comments false alias" "$(field .fix_comments)" '"no"'

run "x phases=bogus"
eq "unknown phase rc" "$rc" 2
run "x phases=plan,plan"
eq "duplicate phase rc" "$rc" 2
run "x phases=plan,review"
eq "gap" "$(field .phases)" '["plan","review"]'
run "x phases=review,implement"
eq "any order" "$(field .phases)" '["review","implement"]'
run "x max-rounds=0"
eq "bad max rc" "$rc" 2
run "x max-rounds=abc"
eq "nan max rc" "$rc" 2
run "x fix-comments=maybe"
eq "bad fix rc" "$rc" 2

out="$("$S" --default plan,implement,review "task only" 2>/dev/null)"
eq "default flag" "$(field .phases)" '["plan","implement","review"]'
out="$("$S" --default plan,implement,review "x phases=rw" 2>/dev/null)"
eq "explicit beats default" "$(field .phases)" '["review","watch"]'

"$S" a b >/dev/null 2>&1
eq "two args rc" "$?" 2

help="$("$S" -h 2>&1)"
eq "help lists max-time" "$([[ "$help" == *"max-time=<n>s|m|h|d"* ]] && echo yes)" yes
eq "help names forever" "$([[ "$help" == *forever_requested* ]] && echo yes)" yes
run "x phases=watch,deploy max-time=forever window=2h"
eq "window without monitor rc" "$rc" 2
run "x phases=deploy,monitor max-time=2h window=forever"
eq "window forever with max-time" "$(field .forever_requested)" true
eq "max-time kept" "$(field .max_time)" '"2h"'

echo "pir-args.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
