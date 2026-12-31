#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp

tool="$here/check-root.sh"
adapter="$here/guard/adapters/claude/check-root.sh"

seed_allow() {
  local dir="$1"
  mkdir -p "$dir/repo"
  cp "$tool" "$here/check-root.mjs" "$dir/repo/"
  chmod +x "$dir/repo/check-root.sh"
  printf '%s\n' README.md shared repo > "$dir/repo/root.allow"
}

hook() { printf '%s' "$1" | "$adapter"; }
field() { jq -r "$1"; }

pack="$TMPROOT/pack"
new_repo "$pack"
seed_allow "$pack"
printf 'ok\n' > "$pack/README.md"
mkdir -p "$pack/shared" "$pack/repo"
printf 'x\n' > "$pack/shared/a.md"
git -C "$pack" add -A
git -C "$pack" commit -q -m seed

out="$(cd "$pack" && repo/check-root.sh 2>&1)"; assert_rc "seeded root passes" 0 $?

printf 'x\n' > "$pack/orphan.md"
git -C "$pack" add -- orphan.md
out="$(cd "$pack" && repo/check-root.sh 2>&1)"; assert_rc "unlisted root file fails" 1 $?
assert_contains "names the file" "$out" "orphan.md"
assert_contains "names the domain rule" "$out" "spoken business domains"
assert_contains "asks for a domain path" "$out" "Propose a domain path"
git -C "$pack" rm -q --cached orphan.md
rm -f "$pack/orphan.md"

mkdir -p "$pack/brandnew"
printf 'x\n' > "$pack/brandnew/x.md"
git -C "$pack" add -- brandnew/x.md
out="$(cd "$pack" && repo/check-root.sh 2>&1)"; assert_rc "unlisted top-level dir fails" 1 $?
assert_contains "names the dir" "$out" "brandnew"
git -C "$pack" rm -q -r --cached brandnew
rm -rf "$pack/brandnew"

out="$(cd "$pack" && repo/check-root.sh --path README.md 2>&1)"; assert_rc "path allowlisted file" 0 $?
out="$(cd "$pack" && repo/check-root.sh --path shared/x.md 2>&1)"; assert_rc "path under allowlisted dir" 0 $?
out="$(cd "$pack" && repo/check-root.sh --path "$pack/shared/y.md" 2>&1)"; assert_rc "abs path under allowlisted dir" 0 $?
out="$(cd "$pack" && repo/check-root.sh --path orphan.md 2>&1)"; assert_rc "path unlisted root file" 1 $?
assert_contains "path names file" "$out" "orphan.md"
out="$(cd "$pack" && repo/check-root.sh --path brandnew/x.md 2>&1)"; assert_rc "path unlisted top-level dir" 1 $?
assert_contains "path names dir" "$out" "brandnew"
out="$(cd "$pack" && repo/check-root.sh --path /tmp/outside.md 2>&1)"; assert_rc "path outside repo skipped" 0 $?

printf '# comment\nREADME.md\nshared # kit\nrepo\n' > "$pack/repo/root.allow"
out="$(cd "$pack" && repo/check-root.sh 2>&1)"; assert_rc "comments stripped" 0 $?

rm -f "$pack/repo/root.allow"
out="$(cd "$pack" && repo/check-root.sh 2>&1)"; assert_rc "missing allowlist" 3 $?
printf '%s\n' README.md shared repo > "$pack/repo/root.allow"

out="$(cd "$pack" && repo/check-root.sh --bogus 2>&1)"; assert_rc "bad flag" 2 $?
out="$(cd "$pack" && repo/check-root.sh --path 2>&1)"; assert_rc "path missing arg" 2 $?
out="$(cd "$pack" && repo/check-root.sh --help)"; assert_rc "help" 0 $?
assert_contains "help names trigger" "$out" "PreToolUse"

out="$(cd "$here/.." && repo/check-root.sh 2>&1)"; assert_rc "this repo passes" 0 $?

out="$(hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$pack/orphan.md\"}}")"
assert_eq "adapter denies unlisted root write" deny "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
assert_contains "adapter reason names rule" "$(field '.hookSpecificOutput.permissionDecisionReason' <<<"$out")" "spoken business domains"
out="$(hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$pack/README.md\"}}")"
assert_eq "adapter allows listed root file" "" "$out"
out="$(hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$pack/brandnew/x.md\"}}")"
assert_eq "adapter denies unlisted top-level dir" deny "$(field '.hookSpecificOutput.permissionDecision' <<<"$out")"
out="$(hook "{\"tool_name\":\"Edit\",\"tool_input\":{\"path\":\"$pack/shared/z.md\"}}")"
assert_eq "adapter allows nested listed dir" "" "$out"
out="$(hook '{"tool_name":"Bash","tool_input":{"file_path":"orphan.md"}}')"
assert_eq "adapter ignores Bash" "" "$out"
out="$("$adapter" --bogus 2>&1)"; assert_rc "adapter bad flag" 2 $?
out="$("$adapter" --help)"; assert_rc "adapter help" 0 $?

wire="$TMPROOT/wire"
new_repo "$wire"
mkdir -p "$wire/repo"
cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$tool" "$here/check-root.mjs" "$wire/repo/"
chmod +x "$wire/repo/"*.sh
printf '%s\n' README.md repo > "$wire/repo/root.allow"
: > "$wire/.privacyallow"
printf 'ok\n' > "$wire/README.md"
git -C "$wire" add -A
git -C "$wire" commit -q -m seed
out="$(cd "$wire" && repo/install-hooks.sh 2>&1)"; assert_rc "install with check-root" 0 $?
assert_contains "pre-push names check-root" "$(cat "$wire/.git/hooks/pre-push")" "check-root.sh"
printf 'x\n' > "$wire/orphan.md"
git -C "$wire" add -- orphan.md
git -C "$wire" commit -q --no-verify -m 'docs: orphan'
out="$(cd "$wire" && .git/hooks/pre-push origin url 2>&1)"; assert_rc "pre-push blocks unlisted root file" 1 $?
assert_contains "pre-push names orphan" "$out" "orphan.md"

finish
