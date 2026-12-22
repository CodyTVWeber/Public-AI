#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp
unset AI_MODEL_MODE

resolve="$here/resolve-model-tier.sh"
tree="$TMPROOT/tree"
mkdir -p "$tree/.ai"

out="$("$resolve" --root "$tree" --tier smart)"
assert_eq "normal smart unchanged" "smart" "$out"
out="$("$resolve" --root "$tree" --tier standard --effort high)"
assert_eq "normal prints effort" "standard high" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort max --mode normal)"
assert_eq "normal keeps max" "fast max" "$out"

out="$("$resolve" --root "$tree" --tier smart --mode eco-model)"
assert_eq "eco-model smart to standard" "standard" "$out"
out="$("$resolve" --root "$tree" --tier standard --mode eco-model)"
assert_eq "eco-model standard to fast" "fast" "$out"
out="$("$resolve" --root "$tree" --tier fast --mode eco-model)"
assert_eq "eco-model fast stays fast" "fast" "$out"
out="$("$resolve" --root "$tree" --tier smart --effort high --mode eco-model)"
assert_eq "eco-model keeps effort" "standard high" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort max --mode eco-model)"
assert_eq "eco-model keeps max" "fast max" "$out"

out="$("$resolve" --root "$tree" --tier smart --mode eco)"
assert_eq "eco alias smart to standard" "standard" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort high --mode eco)"
assert_eq "eco alias keeps effort" "fast high" "$out"

out="$("$resolve" --root "$tree" --tier smart --mode eco-effort)"
assert_eq "eco-effort keeps smart" "smart" "$out"
out="$("$resolve" --root "$tree" --tier standard --mode eco-effort)"
assert_eq "eco-effort keeps standard" "standard" "$out"
out="$("$resolve" --root "$tree" --tier smart --effort max --mode eco-effort)"
assert_eq "eco-effort max to xhigh" "smart xhigh" "$out"
out="$("$resolve" --root "$tree" --tier smart --effort xhigh --mode eco-effort)"
assert_eq "eco-effort xhigh to high" "smart high" "$out"
out="$("$resolve" --root "$tree" --tier standard --effort high --mode eco-effort)"
assert_eq "eco-effort high to medium" "standard medium" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort medium --mode eco-effort)"
assert_eq "eco-effort medium to low" "fast low" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort low --mode eco-effort)"
assert_eq "eco-effort low stays low" "fast low" "$out"

out="$("$resolve" --root "$tree" --tier smart --mode hyper-eco)"
assert_eq "hyper-eco smart to standard" "standard" "$out"
out="$("$resolve" --root "$tree" --tier standard --mode hyper-eco)"
assert_eq "hyper-eco standard to fast" "fast" "$out"
out="$("$resolve" --root "$tree" --tier fast --mode hyper-eco)"
assert_eq "hyper-eco fast stays fast" "fast" "$out"
out="$("$resolve" --root "$tree" --tier smart --effort max --mode hyper-eco)"
assert_eq "hyper-eco smart max" "standard xhigh" "$out"
out="$("$resolve" --root "$tree" --tier standard --effort high --mode hyper-eco)"
assert_eq "hyper-eco standard high" "fast medium" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort medium --mode hyper-eco)"
assert_eq "hyper-eco fast medium" "fast low" "$out"

out="$(AI_MODEL_MODE=eco-model "$resolve" --root "$tree" --tier smart)"
assert_eq "env eco-model" "standard" "$out"
out="$(AI_MODEL_MODE=eco "$resolve" --root "$tree" --tier smart)"
assert_eq "env eco alias" "standard" "$out"
out="$(AI_MODEL_MODE=eco-effort "$resolve" --root "$tree" --tier smart --effort high)"
assert_eq "env eco-effort" "smart medium" "$out"
out="$(AI_MODEL_MODE=hyper-eco "$resolve" --root "$tree" --tier smart --effort high)"
assert_eq "env hyper-eco" "standard medium" "$out"
out="$(AI_MODEL_MODE=normal "$resolve" --root "$tree" --tier smart --mode eco-model)"
assert_eq "flag beats env" "standard" "$out"
out="$(AI_MODEL_MODE=eco-model "$resolve" --root "$tree" --tier smart --mode normal)"
assert_eq "flag normal beats env" "smart" "$out"

printf 'eco-model\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier standard)"
assert_eq "file eco-model" "fast" "$out"
printf 'eco\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier standard)"
assert_eq "file eco alias" "fast" "$out"
printf 'eco-effort\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier smart --effort high)"
assert_eq "file eco-effort" "smart medium" "$out"
printf 'hyper-eco\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier smart --effort high)"
assert_eq "file hyper-eco" "standard medium" "$out"
out="$(AI_MODEL_MODE=normal "$resolve" --root "$tree" --tier smart --effort high)"
assert_eq "env beats file" "smart high" "$out"
printf 'eco-model\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier smart --mode normal)"
assert_eq "flag beats file" "smart" "$out"

printf 'normal\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier smart)"
assert_eq "file normal" "smart" "$out"

"$resolve" --root "$tree" --tier tiny 2>/dev/null; assert_rc "unknown tier" 2 $?
"$resolve" --root "$tree" --tier fast --effort huge 2>/dev/null; assert_rc "unknown effort" 2 $?
"$resolve" --root "$tree" --tier smart --mode weird 2>/dev/null; assert_rc "invalid mode flag" 2 $?
AI_MODEL_MODE=weird "$resolve" --root "$tree" --tier smart 2>/dev/null; assert_rc "invalid mode env" 2 $?
printf 'weird\n' > "$tree/.ai/model-mode"
"$resolve" --root "$tree" --tier smart 2>/dev/null; assert_rc "invalid mode file" 2 $?
"$resolve" --root "$tree" 2>/dev/null; assert_rc "missing tier" 2 $?

finish
