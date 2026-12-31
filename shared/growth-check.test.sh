#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

check="$here/growth-check.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
mkdir -p "$repo/model dir"
printf 'one two three\n' > "$repo/model dir/a.md"
printf 'four five\n' > "$repo/model dir/b.md"
git -C "$repo" add -- .
git -C "$repo" commit -q -m base

cd "$repo"
"$check" snapshot "$TMPROOT/snap.json" "model dir"
out="$("$check" check "$TMPROOT/snap.json" "model dir" 2>&1)"; assert_rc "unchanged passes" 0 $?
assert_contains "net zero reported" "$out" "net 0 words: ok"

printf 'one two three four five six seven\n' > "model dir/a.md"
printf 'six\n' > "model dir/c.md"
out="$("$check" check "$TMPROOT/snap.json" "model dir" 2>&1)"; assert_rc "growth fails" 1 $?
assert_contains "grown file listed" "$out" "+4"
assert_contains "added file listed" "$out" "0 -> 1"
assert_contains "net reported" "$out" "net +5 words: GREW (allow 0)"
out="$("$check" check "$TMPROOT/snap.json" "model dir" --advisory 2>&1)"; assert_rc "advisory growth exits 0" 0 $?
assert_contains "advisory warns" "$out" "WARN growth:"
out="$("$check" check "$TMPROOT/snap.json" "model dir" --allow 5 2>&1)"; assert_rc "allow covers growth" 0 $?
out="$("$check" check HEAD "model dir" 2>&1)"; assert_rc "git ref baseline fails on growth" 1 $?
assert_contains "git ref counts match" "$out" "net +5"

printf 'one\n' > "model dir/a.md"
rm "model dir/c.md"
out="$("$check" check HEAD "model dir" 2>&1)"; assert_rc "shrink passes" 0 $?
assert_contains "shrink is negative" "$out" "net -2 words: ok"
out="$("$check" check HEAD "model dir" --json)"
assert_eq "json over flag" false "$(printf '%s' "$out" | jq .over)"

printf '\0\0\0' > "model dir/bin.dat"
out="$("$check" check HEAD "model dir" 2>&1)"; assert_not_contains "binary skipped" "$out" "bin.dat"

printf '*.out\n' > .gitignore
mkdir -p "model dir/gen"
printf 'a b c d e f g h i j\n' > "model dir/built.out"
out="$("$check" check HEAD "model dir" 2>&1)"
assert_not_contains "gitignored output skipped" "$out" "built.out"
rm .gitignore "model dir/built.out"; rmdir "model dir/gen"

out="$("$check" check no-such-ref "model dir" 2>&1)"; assert_rc "bad base exits 3" 3 $?
out="$("$check" check HEAD 2>&1)"; assert_rc "missing path exits 2" 2 $?
out="$("$check" 2>&1)"; assert_rc "no args exits 2" 2 $?
out="$("$check" -h 2>&1)"; assert_rc "help exits 0" 0 $?
finish
