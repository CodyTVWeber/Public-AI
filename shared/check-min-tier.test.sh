#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

check="$here/check-min-tier.sh"
tree="$TMPROOT/tree"
mkdir -p "$tree/a" "$tree/b" "$tree/c"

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

finish
