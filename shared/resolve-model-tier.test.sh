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

out="$("$resolve" --root "$tree" --tier smart --mode eco)"
assert_eq "eco smart to standard" "standard" "$out"
out="$("$resolve" --root "$tree" --tier standard --mode eco)"
assert_eq "eco standard to fast" "fast" "$out"
out="$("$resolve" --root "$tree" --tier fast --mode eco)"
assert_eq "eco fast stays fast" "fast" "$out"

out="$("$resolve" --root "$tree" --tier fast --effort max --mode eco)"
assert_eq "eco max to high" "fast high" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort xhigh --mode eco)"
assert_eq "eco xhigh to high" "fast high" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort high --mode eco)"
assert_eq "eco high to medium" "fast medium" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort medium --mode eco)"
assert_eq "eco medium to low" "fast low" "$out"
out="$("$resolve" --root "$tree" --tier fast --effort low --mode eco)"
assert_eq "eco low stays low" "fast low" "$out"
out="$("$resolve" --root "$tree" --tier smart --effort high --mode eco)"
assert_eq "eco tier change keeps effort" "standard high" "$out"

out="$(AI_MODEL_MODE=eco "$resolve" --root "$tree" --tier smart)"
assert_eq "env eco" "standard" "$out"
out="$(AI_MODEL_MODE=normal "$resolve" --root "$tree" --tier smart --mode eco)"
assert_eq "flag beats env" "standard" "$out"
out="$(AI_MODEL_MODE=eco "$resolve" --root "$tree" --tier smart --mode normal)"
assert_eq "flag normal beats env eco" "smart" "$out"

printf 'eco\n' > "$tree/.ai/model-mode"
out="$("$resolve" --root "$tree" --tier standard)"
assert_eq "file eco" "fast" "$out"
out="$(AI_MODEL_MODE=normal "$resolve" --root "$tree" --tier standard)"
assert_eq "env beats file" "standard" "$out"
printf 'eco\n' > "$tree/.ai/model-mode"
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
