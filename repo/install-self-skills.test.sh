#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp

tool="$here/install-self-skills.mjs"
pack="$(cd "$here/.." && pwd)"
root="$TMPROOT/pack"

skill() {
  mkdir -p "$1"
  printf '%s\n' '---' "name: $(basename "$1")" '---' '# skill' > "$1/SKILL.md"
}

skill "$root/development/plan/write-plan"
skill "$root/development/intake"
skill "$root/development/intake/intake-bugs"
skill "$root/start-here"
skill "$root/experimental/context-reuse"
skill "$root/development/extra/experimental/hidden"
skill "$root/development/grp/assets/decoy"
skill "$root/test-consumer/ai-source/skills/demo"
mkdir -p "$root/.agents/skills"
ln -s ../../missing "$root/.agents/skills/gone"
mkdir -p "$root/.claude/skills/write-plan"
printf 'team\n' > "$root/.claude/skills/write-plan/SKILL.md"

out="$(node "$tool" --root "$root" 2>/dev/null)"; rc=$?
assert_rc "real directory in a discovery root conflicts" 1 "$rc"
assert_eq "conflict count is one" "1" "$(jq -r '.conflict' <<<"$out")"
assert_eq "stale symlink is removed" "1" "$(jq -r '.remove' <<<"$out")"
[ -L "$root/.agents/skills/write-plan" ] && ok || bad "agents link created"
[ -d "$root/.claude/skills/write-plan" ] && [ ! -L "$root/.claude/skills/write-plan" ] && ok || bad "team directory kept"
[ -L "$root/.cursor/skills/intake-bugs" ] && ok || bad "nested skill linked"
[ -L "$root/.agents/skills/start-here" ] && ok || bad "top-level skill linked"
[ -L "$root/.claude/skills/context-reuse" ] && ok || bad "experimental skill linked"
[ -e "$root/.agents/skills/gone" ] && bad "stale link remains" || ok
[ -e "$root/.agents/skills/demo" ] && bad "test-consumer skill linked" || ok
[ -e "$root/.agents/skills/decoy" ] && bad "assets skill linked" || ok
[ -e "$root/.agents/skills/hidden" ] && bad "nested experimental skill linked" || ok
assert_eq "link is relative" "../../development/plan/write-plan" "$(readlink "$root/.agents/skills/write-plan")"
assert_eq "cursor link matches agents link" "$(readlink "$root/.agents/skills/intake-bugs")" "$(readlink "$root/.cursor/skills/intake-bugs")"

rm -rf "$root/.claude/skills/write-plan"
out="$(node "$tool" --root "$root" 2>/dev/null)"; rc=$?
assert_rc "second apply clears the conflict" 0 "$rc"
assert_eq "second apply creates the missing link" "1" "$(jq -r '.create' <<<"$out")"
out="$(node "$tool" --check --root "$root" 2>/dev/null)"; rc=$?
assert_rc "check is clean" 0 "$rc"
assert_eq "check writes nothing" "0" "$(jq -r '.create + .replace + .remove' <<<"$out")"

skill "$root/development/other/alias-plan"
printf '%s\n' '---' 'name: write-plan' '---' '# dup' > "$root/development/other/alias-plan/SKILL.md"
out="$(node "$tool" --check --root "$root" 2>/dev/null)"; rc=$?
assert_rc "duplicate skill name fails check" 1 "$rc"
assert_contains "names the duplicate" "$out" "write-plan"
[ -e "$root/.agents/skills/alias-plan" ] && bad "check created a link" || ok

node "$tool" --help >/dev/null 2>&1; assert_rc "help exits 0" 0 $?
node "$tool" --nope >/dev/null 2>&1; assert_rc "unknown flag exits 2" 2 $?

out="$(node "$tool" --check --root "$pack" 2>/dev/null)"; rc=$?
assert_rc "this pack's discovery links match its skills" 0 "$rc"
assert_eq "pack check is idle" "0" "$(jq -r '.create + .replace + .remove + .conflict' <<<"$out")"

finish
