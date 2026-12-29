#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp
export HOME="$TMPROOT/nohome"
export NODE_COMPILE_CACHE="${NODE_COMPILE_CACHE:-/tmp/public-ai-node-compile-cache}"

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

home="$TMPROOT/home"
mkdir -p "$home/.claude/skills" "$home/.agents/skills" "$root/repo/ai-setup"
ln -s /tmp/not-the-pack "$home/.claude/skills/mine"
ln -s "$root/development/plan/write-plan" "$home/.agents/skills/retired"
ln -s "$root/repo/ai-setup/AGENTS.md" "$home/.claude/AGENTS.md"
printf 'user\n' > "$home/.claude/CLAUDE.md"
skill "$home/.claude/skills/own-skill"
printf 'notes\n' > "$home/.claude/skills/notes.md"
mkdir -p "$root/shared"
printf '# density\n' > "$root/shared/density.md"
printf '# rules\n[density](../../shared/density.md)\n' > "$root/repo/ai-setup/AGENTS.md"
printf '@AGENTS.md\n' > "$root/repo/ai-setup/CLAUDE.md"
printf '@AGENTS.md\n' > "$root/repo/ai-setup/GEMINI.md"
out="$(node "$tool" --root "$root" --home "$home" 2>/dev/null)"; rc=$?
assert_rc "home install" 0 "$rc"
[ -L "$home/.agents/skills/write-plan" ] && ok || bad "home agents skill"
[ -L "$home/.claude/skills/intake-bugs" ] && ok || bad "home claude skill"
[ -L "$home/.cursor/skills/start-here" ] && ok || bad "home cursor skill"
[ -L "$home/.grok/skills/start-here" ] && ok || bad "home grok skill"
[ -L "$home/.claude/skills/mine" ] && ok || bad "foreign skill kept"
assert_eq "user entries do not conflict" "0" "$(jq -r '.conflict' <<<"$out")"
assert_eq "user entries are kept" "3" "$(jq -r '.kept' <<<"$out")"
assert_eq "kept paths listed" "mine notes.md own-skill" "$(jq -r '.keptPaths | map(split("/")[-1]) | sort | join(" ")' <<<"$out")"
[ -f "$home/.claude/skills/own-skill/SKILL.md" ] && [ -f "$home/.claude/skills/notes.md" ] && ok || bad "user entries on disk"
node "$tool" --check --root "$root" --home "$home" >/dev/null 2>&1; assert_rc "home check with kept entries is clean" 0 $?
[ -e "$home/.agents/skills/retired" ] && bad "stale pack skill remains" || ok
rules="$home/.claude/rules/public-ai.md"
[ -f "$rules" ] && [ ! -L "$rules" ] && ok || bad "claude rules file is real"
assert_eq "rules file marker" "<!-- public-ai:generated from repo/ai-setup/AGENTS.md -->" "$(head -1 "$rules")"
assert_eq "rules link resolves" "$root/shared/density.md" "$(grep -o "$root/shared/[a-z.]*" "$rules")"
[ -e "$root/shared/density.md" ] && ok || bad "rules link target exists"
assert_eq "user CLAUDE.md untouched" "user" "$(cat "$home/.claude/CLAUDE.md")"
[ -e "$home/.claude/AGENTS.md" ] || [ -L "$home/.claude/AGENTS.md" ] && bad "legacy claude AGENTS link remains" || ok
[ -f "$home/.gemini/AGENTS.md" ] && [ ! -L "$home/.gemini/AGENTS.md" ] && ok || bad "gemini rules file"
[ -L "$home/.gemini/GEMINI.md" ] && ok || bad "gemini redirect"
node "$tool" --check --root "$root" --home "$home" >/dev/null 2>&1; assert_rc "rules check is clean" 0 $?
[ -L "$root/.agents/skills/write-plan" ] && ok || bad "pack link stays"
[ -e "$root/.grok" ] && bad "home roots leaked into the pack" || ok
skill_file="$root/development/plan/write-plan/SKILL.md"
assert_eq "home skill resolves" "$(readlink -f "$skill_file")" "$(readlink -f "$home/.agents/skills/write-plan/SKILL.md")"
rm -f "$home/.grok/skills/start-here"
out="$(node "$tool" --check --root "$root" --home "$home" 2>/dev/null)"; rc=$?
assert_rc "home check reports drift" 1 "$rc"
[ -e "$home/.grok/skills/start-here" ] && bad "check wrote a skill" || ok
printf 'mine\n' > "$rules"
out="$(node "$tool" --root "$root" --home "$home" 2>/dev/null)"; rc=$?
assert_rc "real rules file without marker is kept" 0 "$rc"
assert_eq "unmarked rules file stays" "mine" "$(cat "$rules")"
assert_eq "unmarked rules file listed kept" "true" "$(jq -r '.keptPaths | any(endswith("/rules/public-ai.md"))' <<<"$out")"
printf 'tampered\n' >> "$home/.gemini/AGENTS.md"
node "$tool" --check --root "$root" --home "$home" >/dev/null 2>&1; assert_rc "stale rendered file is drift" 1 $?
rm -f "$rules" "$home/.gemini/GEMINI.md"
printf 'g\n' > "$home/.gemini/GEMINI.md"
out="$(node "$tool" --root "$root" --home "$home" 2>/dev/null)"; rc=$?
assert_rc "real GEMINI.md is kept" 0 "$rc"
assert_eq "real GEMINI.md stays" "g" "$(cat "$home/.gemini/GEMINI.md")"
[ -f "$rules" ] && ok || bad "rules file recreated"
node "$tool" --home >/dev/null 2>&1; assert_rc "home without dir exits 2" 2 $?

old="$TMPROOT/old"
mkdir -p "$old/repo" "$old/development/ticket" "$old/development/write-plan" "$TMPROOT/plain"
: > "$old/repo/install-self-skills.mjs"
home2="$TMPROOT/home2"
mkdir -p "$home2/.claude/skills"
ln -s "$old/development/ticket" "$home2/.claude/skills/ticket"
ln -s "$old/development/atpir" "$home2/.claude/skills/atpir"
ln -s "$old/development/write-plan" "$home2/.claude/skills/write-plan"
ln -s "$TMPROOT/plain" "$home2/.claude/skills/mine2"
out="$(node "$tool" --root "$root" --home "$home2" 2>/dev/null)"; rc=$?
assert_rc "former pack links home install" 0 "$rc"
assert_eq "former pack links are removed" "2" "$(jq -r '.remove' <<<"$out")"
[ -e "$home2/.claude/skills/ticket" ] || [ -L "$home2/.claude/skills/ticket" ] && bad "ticket link remains" || ok
[ -L "$home2/.claude/skills/atpir" ] && bad "dangling former link remains" || ok
[ -L "$home2/.claude/skills/mine2" ] && ok || bad "non-pack link kept"
assert_eq "non-pack link listed kept" "mine2" "$(jq -r '.keptPaths | map(split("/")[-1]) | join(" ")' <<<"$out")"
assert_eq "shipped name moves to this pack" "$(readlink -f "$root/development/plan/write-plan")" "$(readlink -f "$home2/.claude/skills/write-plan")"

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

bare="$TMPROOT/bare"
skill "$bare/development/one"
node "$tool" --root "$bare" >/dev/null 2>&1
rm -rf "$bare/.claude/skills"
out="$(HOME="$TMPROOT/emptyhome-bare" node "$tool" --check --root "$bare" 2>/dev/null)"; rc=$?
assert_rc "check skips missing pack claude root" 0 "$rc"
assert_eq "missing claude root is not create drift" "0" "$(jq -r '.create' <<<"$out")"
out="$(HOME="$TMPROOT/emptyhome-bare" node "$tool" --root "$bare" 2>/dev/null)"; rc=$?
assert_rc "apply creates missing pack claude root" 0 "$rc"
[ -L "$bare/.claude/skills/one" ] && ok || bad "apply creates claude link"

home4="$TMPROOT/home4"
mkdir -p "$home4/.claude/rules" "$home4/.gemini"
printf 'theirs\n' > "$TMPROOT/theirs.md"
ln -s "$TMPROOT/theirs.md" "$home4/.claude/rules/public-ai.md"
ln -s "$pack/repo/ai-setup/AGENTS.md" "$home4/.gemini/AGENTS.md"
out="$(node "$tool" --root "$pack" --home "$home4" 2>/dev/null)"; rc=$?
assert_rc "foreign rules link is kept" 0 "$rc"
assert_eq "foreign rules link untouched" "$TMPROOT/theirs.md" "$(readlink "$home4/.claude/rules/public-ai.md")"
assert_eq "foreign rules link listed kept" "true" "$(jq -r '.keptPaths | any(endswith("/rules/public-ai.md"))' <<<"$out")"
[ -L "$home4/.gemini/AGENTS.md" ] && bad "pack-owned rules link not replaced" || ok
[ -f "$home4/.gemini/AGENTS.md" ] && ok || bad "pack-owned rules link becomes a file"
rm -f "$home4/.gemini/AGENTS.md"
ln -s "$TMPROOT/theirs.md" "$home4/.gemini/AGENTS.md"
node "$tool" --root "$pack" --home "$home4" >/dev/null 2>&1; assert_rc "foreign gemini link is kept" 0 $?
assert_eq "foreign gemini link untouched" "$TMPROOT/theirs.md" "$(readlink "$home4/.gemini/AGENTS.md")"

spaced="$TMPROOT/pack with space"
mkdir -p "$spaced/repo/ai-setup" "$spaced/shared"
printf '# d\n' > "$spaced/shared/density.md"
printf '# rules\n[density](../../shared/density.md)\n' > "$spaced/repo/ai-setup/AGENTS.md"
node "$tool" --root "$spaced" --home "$TMPROOT/home5" >/dev/null 2>&1
spaced_link="$(grep -o '](/[^)]*)' "$TMPROOT/home5/.claude/rules/public-ai.md" | sed 's/^](//; s/)$//; s/%20/ /g')"
[ -e "$spaced_link" ] && ok || bad "rendered link resolves with a space in the pack path"
grep -q '](/[^)]* [^)]*)' "$TMPROOT/home5/.claude/rules/public-ai.md" && bad "raw space in rendered link" || ok

home3="$TMPROOT/home3"
node "$tool" --root "$pack" --home "$home3" >/dev/null 2>&1
rendered="$home3/.claude/rules/public-ai.md"
missing=0
while IFS= read -r target; do
  [ -e "$target" ] || missing=$((missing + 1))
done < <(grep -o '](/[^)]*shared/[^)]*)' "$rendered" | sed 's/^](//; s/)$//')
assert_eq "every rendered shared link exists" "0" "$missing"
[ "$(grep -c '](\.\./' "$rendered")" = 0 ] && ok || bad "relative links left in rendered file"

cov="$TMPROOT/cover"
skill "$cov/development/plan/write-plan"
skill "$cov/start-here"
skill "$cov/development/solo"
uh="$TMPROOT/uh"
mkdir -p "$uh/.claude/skills"
for d in "$cov/development/plan/write-plan" "$cov/start-here" "$cov/development/solo"; do
  ln -s "$d" "$uh/.claude/skills/$(basename "$d")"
done
out="$(HOME="$uh" node "$tool" --root "$cov" 2>/dev/null)"; rc=$?
assert_rc "covered pack-root install" 0 "$rc"
[ -e "$cov/.claude/skills" ] && bad "covered root is created" || ok
[ -L "$cov/.agents/skills/solo" ] && ok || bad "agents root still linked when covered"

mkdir -p "$cov/.claude/skills"
ln -s ../../development/solo "$cov/.claude/skills/solo"
out="$(HOME="$uh" node "$tool" --root "$cov" 2>/dev/null)"; rc=$?
assert_rc "covered install removes own links" 0 "$rc"
assert_eq "covered own link removed" "1" "$(jq -r '.remove' <<<"$out")"
[ -L "$cov/.claude/skills/solo" ] && bad "own link remains when covered" || ok

rm "$uh/.claude/skills/solo"
out="$(HOME="$uh" node "$tool" --root "$cov" 2>/dev/null)"; rc=$?
assert_rc "partial coverage install" 0 "$rc"
[ -L "$cov/.claude/skills/solo" ] && ok || bad "partial coverage keeps the root"

out="$(HOME="$TMPROOT/emptyhome" node "$tool" --root "$cov" 2>/dev/null)"; rc=$?
assert_rc "uncovered install" 0 "$rc"
[ -L "$cov/.claude/skills/write-plan" ] && ok || bad "uncovered root is created"

prod="$TMPROOT/prod"
skill "$prod/development/everywhere"
skill "$prod/development/only-cursor"
printf '%s\n' '---' 'name: only-cursor' 'products: [cursor]' '---' '# skill' > "$prod/development/only-cursor/SKILL.md"
skill "$prod/development/two"
printf '%s\n' '---' 'name: two' 'products: ["cursor", agents]' '---' '# skill' > "$prod/development/two/SKILL.md"
mkdir -p "$prod/.claude/skills"
ln -s ../../development/only-cursor "$prod/.claude/skills/only-cursor"
out="$(node "$tool" --root "$prod" 2>/dev/null)"; rc=$?
assert_rc "products install" 0 "$rc"
[ -L "$prod/.cursor/skills/only-cursor" ] && ok || bad "listed root linked"
[ -e "$prod/.agents/skills/only-cursor" ] && bad "unlisted agents root linked" || ok
[ -e "$prod/.claude/skills/only-cursor" ] && bad "stale link in unlisted root remains" || ok
[ -L "$prod/.agents/skills/two" ] && [ -L "$prod/.cursor/skills/two" ] && ok || bad "two listed roots linked"
[ -e "$prod/.claude/skills/two" ] && bad "two linked in claude" || ok
[ -L "$prod/.claude/skills/everywhere" ] && [ -L "$prod/.agents/skills/everywhere" ] && ok || bad "absent products links every root"
out="$(node "$tool" --check --root "$prod" 2>/dev/null)"; rc=$?
assert_rc "products check is clean" 0 "$rc"
pcl="$TMPROOT/prodhome"
node "$tool" --root "$prod" --home "$pcl" >/dev/null 2>&1
[ -L "$pcl/.cursor/skills/only-cursor" ] && [ ! -e "$pcl/.grok/skills/only-cursor" ] && ok || bad "home install honors products"
[ -L "$pcl/.grok/skills/everywhere" ] && ok || bad "home grok links absent products"
skill "$prod/development/bad"
printf '%s\n' '---' 'name: bad' 'products: [vim]' '---' '# skill' > "$prod/development/bad/SKILL.md"
out="$(node "$tool" --root "$prod" 2>&1)"; rc=$?
assert_rc "unknown product exits non-zero" 2 "$rc"
assert_contains "names the unknown product" "$out" "vim"

finish
