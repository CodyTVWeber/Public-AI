#!/usr/bin/env bash
set -uo pipefail
S="$(cd "$(dirname "$0")/.." && pwd)/implement_commit-msg.sh"
pass=0
fail=0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/eq.sh"

eq "two items" "$("$S" feat/demo "add parser" "wire config")" "feat/demo: 1. add parser 2. wire config"
eq "one item" "$("$S" fix/x "repair the cache")" "fix/x: 1. repair the cache"
eq "whitespace" "$("$S" b "  spaced    out  " "tab	here")" "b: 1. spaced out 2. tab here"
eq "newline collapsed" "$("$S" b "line one
line two")" "b: 1. line one line two"
eq "single output line" "$("$S" b a b c | wc -l | tr -d ' ')" 1

"$S" feat/demo >/dev/null 2>&1
eq "no items rc" "$?" 2
"$S" >/dev/null 2>&1
eq "no args rc" "$?" 2
"$S" feat/demo "ok" "   " >/dev/null 2>&1
eq "blank item rc" "$?" 2
"$S" "  " "item" >/dev/null 2>&1
eq "blank branch rc" "$?" 2

echo "implement_commit-msg.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
