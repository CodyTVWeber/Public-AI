#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

cross="$here/check-1k-cross.sh"

repo="$TMPROOT/repo"
new_repo "$repo"
git -C "$repo" checkout -q -b main
seq 1 999 > "$repo/small.txt"
seq 1 1005 > "$repo/big.txt"
seq 1 5 > "$repo/tiny.txt"
git -C "$repo" add -- .
git -C "$repo" commit -q -m base
git -C "$repo" checkout -q -b feature
seq 1 1001 > "$repo/small.txt"
seq 1 1100 > "$repo/big.txt"
seq 1 1500 > "$repo/new.txt"
seq 1 2000 > "$repo/pkg.lock"
seq 1 6 > "$repo/tiny.txt"
git -C "$repo" add -- .
git -C "$repo" commit -q -m change
out="$(cd "$repo" && "$cross" main 2>&1)"; rc=$?
assert_rc "crossing detected" 1 $rc
assert_contains "small crossed" "$out" "small.txt: 999 -> 1001"
assert_contains "new file counted" "$out" "new.txt: 0 -> 1500"
assert_not_contains "already-big file not flagged" "$out" "big.txt"
assert_not_contains "lock ignored" "$out" "pkg.lock"
assert_not_contains "tiny ignored" "$out" "tiny.txt"
out="$(cd "$repo" && "$cross" main --json)"
assert_eq "json count" 2 "$(printf '%s' "$out" | jq length)"
git -C "$repo" checkout -q main
out="$(cd "$repo" && "$cross" main 2>&1)"; assert_rc "no diff passes" 0 $?
git -C "$repo" checkout -q feature
seq 1 1050 > "$repo/tiny.txt"
out="$(cd "$repo" && "$cross" main --worktree 2>&1)"
assert_contains "worktree mode sees uncommitted" "$out" "tiny.txt: 5 -> 1050"
out="$(cd "$repo" && "$cross" no-such-ref 2>&1)"; assert_rc "bad base exits 3" 3 $?
out="$(cd "$repo" && "$cross" 2>&1)"; assert_rc "missing base exits 2" 2 $?
finish
