#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp
unset PRIVACY_REQUIRE_PATTERNS

script="$here/check-privacy.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
mkdir -p "$repo/scripts" "$repo/repo/setup-repo/assets/scripts"
cp "$script" "$repo/scripts/check-privacy.sh"
cp "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$repo/scripts/"
cp "$here/setup-repo/assets/scripts/default-branch.sh" "$repo/repo/setup-repo/assets/scripts/"
: > "$repo/.privacyallow"
git -C "$repo" add -- .
git -C "$repo" commit -q -m init
git -C "$repo" branch -M main

ticket="AB""C-12"
pfile="$repo/.git/info/privacy-patterns"
msg="$TMPROOT/msg"
run() { (cd "$repo" && scripts/check-privacy.sh "$@" 2>&1); }
stage() { printf '%s\n' "$2" > "$repo/$1"; git -C "$repo" add -- "$1"; }
reset() { git -C "$repo" reset -q; git -C "$repo" clean -fdq -- . ':!scripts' ':!.privacyallow'; : > "$repo/.privacyallow"; }

out="$(run -h)"; assert_rc "help -h exits 0" 0 $?
assert_contains "help -h names usage" "$out" "Usage:"
out="$(run --help)"; assert_rc "help --help exits 0" 0 $?
assert_contains "help --help names modes" "$out" "--range"

out="$(run --bogus)"; assert_rc "unknown flag exits 2" 2 $?
out="$(run --message)"; assert_rc "message without file exits 2" 2 $?
out="$(run --range)"; assert_rc "range without value exits 2" 2 $?
out="$(run --message "$TMPROOT/missing-msg")"; assert_rc "missing message file exits 3" 3 $?
out="$(run --range nope..HEAD)"; assert_rc "bad range exits 3" 3 $?
out="$(cd "$TMPROOT" && "$script" 2>&1)"; assert_rc "outside repo exits 3" 3 $?

stage a.txt "plain text"
out="$(run --content)"; assert_rc "content clean without patterns warns and passes" 0 $?
assert_contains "content missing patterns warns" "$out" "no local patterns file"
out="$(run --paths)"; assert_rc "paths clean without patterns warns and passes" 0 $?
out="$(run)"; assert_rc "all mode clean without patterns warns and passes" 0 $?
reset

stage a.txt "see $ticket"
out="$(run --content)"; assert_rc "content blocks ticket" 1 $?
out="$(run --paths)"; assert_rc "paths ignores content ticket" 0 $?
out="$(run)"; assert_rc "all mode blocks content ticket" 1 $?
reset

stage "$ticket-name.txt" "fine"
out="$(run --paths)"; assert_rc "paths blocks ticket name" 1 $?
out="$(run --content)"; assert_rc "content ignores ticket name" 0 $?
out="$(run)"; assert_rc "all mode blocks ticket name" 1 $?
reset

printf 'fix: tidy\n' > "$msg"
out="$(run --message "$msg")"; assert_rc "message clean passes" 0 $?
printf 'fix: see %s\n' "$ticket" > "$msg"
out="$(run --message "$msg")"; assert_rc "message blocks ticket" 1 $?

rm -f "$pfile"
stage a.txt "plain text"
out="$(run --strict --content)"; assert_rc "strict content missing patterns blocks" 1 $?
out="$(run --strict --paths)"; assert_rc "strict paths missing patterns blocks" 1 $?
out="$(run --strict)"; assert_rc "strict all missing patterns blocks" 1 $?
out="$(run --strict --message "$msg")"; assert_rc "strict message missing patterns blocks" 1 $?
printf 'zorb''co[a-z]*\n' > "$pfile"
out="$(run --strict --content)"; assert_rc "strict content with patterns passes" 0 $?
out="$(run --strict --paths)"; assert_rc "strict paths with patterns passes" 0 $?
reset

printf 'plain\n' > "$repo/ok.txt"
git -C "$repo" add -- ok.txt
git -C "$repo" commit -q -m "add ok"
out="$(run --strict --range HEAD~1..HEAD)"; assert_rc "strict range with patterns clean passes" 0 $?
rm -f "$pfile"
out="$(run --strict --range HEAD~1..HEAD)"; assert_rc "strict range missing patterns blocks" 1 $?
assert_contains "strict range names patterns" "$out" "info/privacy-patterns"
printf 'zorb''co[a-z]*\n' > "$pfile"
printf 'see %s\n' "$ticket" > "$repo/bad.txt"
git -C "$repo" add -- bad.txt
git -C "$repo" commit -q -m "add bad"
out="$(run --range HEAD~1..HEAD)"; assert_rc "range blocks bad content" 1 $?
out="$(run --strict --range HEAD~1..HEAD)"; assert_rc "strict range blocks bad content" 1 $?

out="$(run --content --strict)"; assert_rc "flag order content then strict with patterns on clean index" 0 $?
stage a.txt "plain text"
out="$(run --strict --content)"; assert_rc "strict then content clean passes" 0 $?
reset

mkdir -p "$repo/repo"
cp "$here/lib-privacy-scan.sh" "$repo/repo/lib-privacy-scan.sh"
git -C "$repo" add -- repo/lib-privacy-scan.sh
out="$(run --content)"; assert_rc "self-exclude skips privacy scan lib patterns" 0 $?
reset

printf 'zorb''co[a-z]*\n' > "$pfile"
stage a.txt "plain text"
out="$(run)"; assert_rc "hook shape: pre-commit default clean passes" 0 $?
reset
stage a.txt "see $ticket"
out="$(run)"; assert_rc "hook shape: pre-commit default blocks staged ticket" 1 $?
reset
printf 'fix: see %s\n' "$ticket" > "$msg"
out="$(run --message "$msg")"; assert_rc "hook shape: commit-msg blocks tracker key" 1 $?
printf 'fix: tidy\n' > "$msg"
out="$(run --message "$msg")"; assert_rc "hook shape: commit-msg clean passes" 0 $?

printf 'clean\n' > "$repo/push-ok.txt"
git -C "$repo" add -- push-ok.txt
git -C "$repo" commit -q -m "push ok"
out="$(run --range auto)"; assert_rc "hook shape: pre-push --range auto clean passes" 0 $?
printf 'see %s\n' "$ticket" > "$repo/push-bad.txt"
git -C "$repo" add -- push-bad.txt
git -C "$repo" commit -q -m "push bad"
out="$(run --range auto)"; assert_rc "hook shape: pre-push --range auto blocks unpushed ticket" 1 $?

ci_patterns="$TMPROOT/ci-patterns"
printf 'zorb''co[a-z]*\n' > "$ci_patterns"
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$ci_patterns" scripts/check-privacy.sh --range HEAD~1..HEAD 2>&1)"
assert_rc "ci shape: PUBLIC_AI_PRIVACY_PATTERNS plus --range still blocks" 1 $?
git -C "$repo" reset -q --hard HEAD~1
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$ci_patterns" scripts/check-privacy.sh --range HEAD~1..HEAD 2>&1)"
assert_rc "ci shape: PUBLIC_AI_PRIVACY_PATTERNS plus --range clean passes" 0 $?

out="$(run --help)"
assert_contains "help names content mode" "$out" "--content"
assert_contains "help names paths mode" "$out" "--paths"
assert_contains "help names message mode" "$out" "--message"
assert_contains "help names strict" "$out" "--strict"
assert_contains "help points at PRIVACY.md" "$out" "PRIVACY.md"

finish
