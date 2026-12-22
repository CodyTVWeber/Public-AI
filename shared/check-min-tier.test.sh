#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp
unset AI_MODEL_MODE

check="$here/check-min-tier.sh"
tree="$TMPROOT/tree"
mkdir -p "$tree/a" "$tree/b" "$tree/c" "$tree/.ai"

printf -- '---\nname: alpha\nmin-tier: {orchestrator: standard, worker: fast}\n---\n' > "$tree/a/SKILL.md"
printf -- '---\nname: beta\nmin-tier: standard\n---\n' > "$tree/b/SKILL.md"
printf -- '---\nname: gamma\n---\n' > "$tree/c/SKILL.md"

"$check" --root "$tree" 2>/dev/null; assert_rc "valid labels pass" 0 $?
"$check" --root "$tree" --skill alpha --tier fast --role worker; assert_rc "worker fast meets fast" 0 $?
"$check" --root "$tree" --skill alpha --tier fast --role orchestrator 2>/dev/null; assert_rc "orchestrator fast below standard" 1 $?
"$check" --root "$tree" --skill alpha --tier smart --role orchestrator; assert_rc "smart above floor" 0 $?
"$check" --root "$tree" --skill alpha --tier fast 2>/dev/null; assert_rc "map needs role" 2 $?
"$check" --root "$tree" --skill alpha --tier fast --role ghost 2>/dev/null; assert_rc "unknown role" 2 $?
"$check" --root "$tree" --skill beta --tier fast 2>/dev/null; assert_rc "scalar floor blocks fast" 1 $?
"$check" --root "$tree" --skill beta --tier standard --role any; assert_rc "scalar floor met" 0 $?
"$check" --root "$tree" --skill gamma --tier fast; assert_rc "no label no floor" 0 $?
"$check" --root "$tree" --skill nope --tier fast 2>/dev/null; assert_rc "unknown skill" 2 $?
"$check" --root "$tree" --skill beta --tier tiny 2>/dev/null; assert_rc "unknown tier" 2 $?

printf -- '---\nname: delta\nmin-tier: mega\n---\n' > "$tree/c/SKILL.md"
"$check" --root "$tree" 2>/dev/null; assert_rc "bad scalar fails" 1 $?
printf -- '---\nname: delta\nmin-tier: {worker: mega}\n---\n' > "$tree/c/SKILL.md"
"$check" --root "$tree" 2>/dev/null; assert_rc "bad map value fails" 1 $?

printf -- '---\nname: gamma\n---\n' > "$tree/c/SKILL.md"
mkdir -p "$tree/d"
printf -- '---\nname: epsilon\nmin-tier: smart\n---\n' > "$tree/d/SKILL.md"
"$check" --root "$tree" --skill epsilon --tier standard --mode eco; assert_rc "eco alias smart floor to standard" 0 $?
"$check" --root "$tree" --skill epsilon --tier fast --mode eco 2>/dev/null; assert_rc "eco alias still blocks fast" 1 $?
"$check" --root "$tree" --skill epsilon --tier standard --mode eco-model; assert_rc "eco-model smart floor to standard" 0 $?
"$check" --root "$tree" --skill epsilon --tier fast --mode eco-model 2>/dev/null; assert_rc "eco-model still blocks fast" 1 $?
"$check" --root "$tree" --skill beta --tier fast --mode eco-model; assert_rc "eco-model standard floor to fast" 0 $?
"$check" --root "$tree" --skill alpha --tier fast --role orchestrator --mode eco-model; assert_rc "eco-model map floor steps" 0 $?
"$check" --root "$tree" --skill epsilon --tier standard --mode eco-effort 2>/dev/null; assert_rc "eco-effort keeps smart floor" 1 $?
"$check" --root "$tree" --skill beta --tier fast --mode eco-effort 2>/dev/null; assert_rc "eco-effort keeps standard floor" 1 $?
"$check" --root "$tree" --skill epsilon --tier standard --mode hyper-eco; assert_rc "hyper-eco smart floor to standard" 0 $?
"$check" --root "$tree" --skill beta --tier fast --mode hyper-eco; assert_rc "hyper-eco standard floor to fast" 0 $?
"$check" --root "$tree" --skill epsilon --tier fast --mode hyper-eco 2>/dev/null; assert_rc "hyper-eco still blocks fast" 1 $?

AI_MODEL_MODE=eco "$check" --root "$tree" --skill beta --tier fast
assert_rc "env eco steps floor" 0 $?
AI_MODEL_MODE=eco-model "$check" --root "$tree" --skill beta --tier fast
assert_rc "env eco-model steps floor" 0 $?
AI_MODEL_MODE=eco-effort "$check" --root "$tree" --skill beta --tier fast 2>/dev/null
assert_rc "env eco-effort keeps floor" 1 $?
AI_MODEL_MODE=hyper-eco "$check" --root "$tree" --skill beta --tier fast
assert_rc "env hyper-eco steps floor" 0 $?
AI_MODEL_MODE=normal "$check" --root "$tree" --skill beta --tier fast --mode eco-model
assert_rc "flag eco-model beats env" 0 $?
AI_MODEL_MODE=eco-model "$check" --root "$tree" --skill beta --tier fast --mode normal 2>/dev/null
assert_rc "flag normal beats env eco-model" 1 $?

printf 'eco\n' > "$tree/.ai/model-mode"
"$check" --root "$tree" --skill beta --tier fast
assert_rc "file eco steps floor" 0 $?
printf 'eco-effort\n' > "$tree/.ai/model-mode"
"$check" --root "$tree" --skill beta --tier fast 2>/dev/null
assert_rc "file eco-effort keeps floor" 1 $?
printf 'hyper-eco\n' > "$tree/.ai/model-mode"
"$check" --root "$tree" --skill beta --tier fast
assert_rc "file hyper-eco steps floor" 0 $?
AI_MODEL_MODE=normal "$check" --root "$tree" --skill beta --tier fast 2>/dev/null
assert_rc "env beats file for floor" 1 $?
"$check" --root "$tree" --skill beta --tier fast --mode normal 2>/dev/null
assert_rc "flag beats file for floor" 1 $?

"$check" --root "$tree" --skill beta --tier standard --mode weird 2>/dev/null; assert_rc "invalid mode exit 2" 2 $?

finish
