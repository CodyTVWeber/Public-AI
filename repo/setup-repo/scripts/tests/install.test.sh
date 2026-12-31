#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

install="$here/../install.sh"

mk() {
  new_repo "$1"
  printf 'x\n' > "$1/f.txt"
  git -C "$1" add -- .
  git -C "$1" commit -qm base
}

g_a() {
a="$TMPROOT/a"; mk "$a"
out="$("$install" "$a" 2>&1)"; assert_rc "default install ok" 0 $?
for f in .ai/rules/ban-comments.md .ai/rules/ban-worktrees.md .ai/rules/docs-current-or-dated.md scripts/clean-code/check-clean-code.sh scripts/clean-code/lint-docs.sh .githooks/pre-commit; do
  [ -e "$a/$f" ] && ok || bad "installed $f"
done
assert_eq "claude rules link" "../.ai/rules" "$(readlink "$a/.claude/rules")"
assert_contains "report names the link" "$(jq -r .claude_link.status <<<"$("$install" "$a" 2>/dev/null)")" "same"
assert_eq "hooksPath set" ".githooks" "$(git -C "$a" config --local core.hooksPath)"
assert_contains "claude hooks wired" "$(cat "$a/.claude/settings.json")" "adapters/claude/lint-docs.sh"
assert_contains "pre-tool guard wired" "$(cat "$a/.claude/settings.json")" "adapters/claude/push-mr-guard.sh"
assert_contains "snippet in CLAUDE.md" "$(cat "$a/CLAUDE.md")" "## Clean code and small MRs"
assert_contains "snippet says a miss fails the change" "$(cat "$a/CLAUDE.md")" "fail the change on a miss"
assert_contains "snippet names the worktree ban" "$(cat "$a/CLAUDE.md")" "ban-worktrees.md"
for f in scripts/clean-code/code-quality-check.sh scripts/clean-code/cleancode/cli.mjs scripts/clean-code/cleancode/lexer.mjs; do
  [ -e "$a/$f" ] && ok || bad "installed $f"
done
[ -x "$a/scripts/clean-code/code-quality-check.sh" ] && ok || bad "analyzer wrapper executable"
for f in adapters/claude/push-mr-guard.sh adapters/claude/post-git-check.sh adapters/claude/code-quality-check.sh adapters/claude/lint-docs.sh; do
  [ -x "$a/scripts/clean-code/$f" ] && ok || bad "adapter $f installed and executable"
done
[ -f "$a/scripts/clean-code/cleancode/adapters/claude/main.mjs" ] && ok || bad "node hook adapter installed"
assert_eq "PostToolUse analyzer matcher" '"Write|Edit|MultiEdit"' "$(jq -c '.hooks.PostToolUse[] | select(.hooks[].command | endswith("code-quality-check.sh --hook")) | .matcher' "$a/.claude/settings.json")"
assert_contains "Stop hook wired" "$(cat "$a/.claude/settings.json")" "code-quality-check.sh --stop-hook"
assert_contains "post-git hook wired on Bash" "$(jq -c '[.hooks.PostToolUse[] | select(.matcher == "Bash") | .hooks[].command]' "$a/.claude/settings.json")" "post-git-check.sh"
assert_eq "Stop group has no matcher" "null" "$(jq -c '.hooks.Stop[0].matcher' "$a/.claude/settings.json")"
assert_contains "installed analyzer runs" "$(cd "$a" && scripts/clean-code/code-quality-check.sh --list-rules)" "param-count"
printf 'export const x = 1;\n// note\n' > "$a/probe.ts"
(cd "$a" && jq -nc --arg f "$a/probe.ts" '{tool_input:{file_path:$f},cwd:"."}' | scripts/clean-code/adapters/claude/code-quality-check.sh --hook >/dev/null 2>&1); assert_rc "installed hook blocks an added comment" 2 $?
rm "$a/probe.ts"

out="$("$install" "$a" 2>&1)"; assert_rc "reinstall ok" 0 $?
assert_eq "snippet appended once" "1" "$(grep -c '## Clean code and small MRs' "$a/CLAUDE.md")"
assert_eq "PostToolUse hooks registered once" "3" "$(jq '[.hooks.PostToolUse[].hooks[]] | length' "$a/.claude/settings.json")"
assert_eq "Stop hook registered once" "1" "$(jq '[.hooks.Stop[].hooks[]] | length' "$a/.claude/settings.json")"

printf '#!/usr/bin/env bash\necho mine\n' > "$a/scripts/clean-code/check-mr-size.sh"
json="$("$install" "$a" --no-githooks 2>/dev/null)"
assert_eq "differing file kept" "differs" "$(jq -r '.files[] | select(.path == "scripts/clean-code/check-mr-size.sh") | .status' <<<"$json")"
json="$("$install" "$a" --no-githooks --force 2>/dev/null)"
assert_eq "force overwrites" "overwrite" "$(jq -r '.files[] | select(.path == "scripts/clean-code/check-mr-size.sh") | .status' <<<"$json")"

"$install" "$TMPROOT/missing" >/dev/null 2>&1; assert_rc "non-repo target is usage error" 2 $?
"$install" "$a" --bogus >/dev/null 2>&1; assert_rc "bad flag" 2 $?

assert_eq "every default hook registers an explicit timeout" "true" "$(jq -r '[.hooks[][].hooks[] | .timeout | type == "number"] | all' "$a/.claude/settings.json")"
assert_eq "guard timeout" "20" "$(jq -r '.hooks.PreToolUse[].hooks[] | select(.command | endswith("push-mr-guard.sh")) | .timeout' "$a/.claude/settings.json")"
assert_eq "post-git timeout" "20" "$(jq -r '.hooks.PostToolUse[].hooks[] | select(.command | endswith("post-git-check.sh")) | .timeout' "$a/.claude/settings.json")"
assert_eq "stop timeout" "60" "$(jq -r '.hooks.Stop[].hooks[].timeout' "$a/.claude/settings.json")"
assert_eq "analyzer timeout" "20" "$(jq -r '.hooks.PostToolUse[].hooks[] | select(.command | endswith("code-quality-check.sh --hook")) | .timeout' "$a/.claude/settings.json")"
assert_eq "docs-lint timeout" "10" "$(jq -r '.hooks.PostToolUse[].hooks[] | select(.command | endswith("lint-docs.sh")) | .timeout' "$a/.claude/settings.json")"
}
par a g_a

g_b() {
b="$TMPROOT/b"; mk "$b"
printf '# Rules\n' > "$b/AGENTS.md"
printf '@AGENTS.md\n' > "$b/CLAUDE.md"
out="$("$install" "$b" --no-githooks 2>&1)"; assert_rc "no-githooks install ok" 0 $?
[ -e "$b/.githooks" ] && bad "githooks skipped" ".githooks exists" || ok
assert_eq "hooksPath untouched" "" "$(git -C "$b" config --local --get core.hooksPath || true)"
assert_contains "snippet in AGENTS.md" "$(cat "$b/AGENTS.md")" "## Clean code and small MRs"
assert_eq "pointer CLAUDE.md untouched" "@AGENTS.md" "$(cat "$b/CLAUDE.md")"
}
par b g_b

g_c() {
c="$TMPROOT/c"; mk "$c"
out="$("$install" "$c" --no-agent-hooks 2>&1)"; assert_rc "no-agent-hooks install ok" 0 $?
[ -e "$c/.claude/settings.json" ] && bad "claude hooks skipped" "settings.json exists" || ok
}
par c g_c

g_c2() {
c2="$TMPROOT/c2"; mk "$c2"
"$install" "$c2" --no-claude-link >/dev/null 2>&1; assert_rc "no-claude-link install ok" 0 $?
[ -e "$c2/.claude/rules" ] && bad "no-claude-link skips the link" || ok
[ -e "$c2/.ai/rules/clean-code.md" ] && ok || bad "no-claude-link still installs rules"
}
par c2 g_c2

g_c3() {
c3="$TMPROOT/c3"; mk "$c3"; mkdir -p "$c3/.claude/rules"; printf 'mine\n' > "$c3/.claude/rules/team.md"
out="$("$install" "$c3" 2>&1)"; assert_rc "real .claude/rules does not fail the install" 0 $?
assert_contains "real .claude/rules is reported" "$out" "claude link: .claude/rules exists"
assert_eq "team rule untouched" "mine" "$(cat "$c3/.claude/rules/team.md")"
assert_eq "conflict status in the report" "conflict" "$("$install" "$c3" --dry-run 2>/dev/null | jq -r .claude_link.status)"
}
par c3 g_c3

g_d() {
d="$TMPROOT/d"; mk "$d"
mkdir -p "$d/.claude"
cat > "$d/.claude/settings.json" <<'JSON'
{"permissions":{"allow":["Bash(ls)"]},"hooks":{"PostToolUse":[{"matcher":"Write|Edit|MultiEdit","hooks":[{"type":"command","command":"echo mine"}]}],"Stop":[{"hooks":[{"type":"command","command":"echo done"}]}]}}
JSON
out="$("$install" "$d" --no-rules --no-githooks 2>&1)"; assert_rc "no-rules install ok" 0 $?
[ -e "$d/.ai/rules" ] && bad "no-rules skips rules" ".ai/rules exists" || ok
[ -e "$d/scripts/clean-code/cleancode/cli.mjs" ] && ok || bad "no-rules still installs the analyzer"
assert_eq "existing permissions kept" '["Bash(ls)"]' "$(jq -c '.permissions.allow' "$d/.claude/settings.json")"
assert_eq "existing PostToolUse hook kept and merged into its group" '["echo mine","\"$CLAUDE_PROJECT_DIR\"/scripts/clean-code/adapters/claude/code-quality-check.sh --hook"]' "$(jq -c '[.hooks.PostToolUse[] | select(.matcher == "Write|Edit|MultiEdit") | .hooks[].command]' "$d/.claude/settings.json")"
assert_eq "existing Stop hook kept and merged into its group" '["echo done","\"$CLAUDE_PROJECT_DIR\"/scripts/clean-code/adapters/claude/code-quality-check.sh --stop-hook"]' "$(jq -c '[.hooks.Stop[0].hooks[].command]' "$d/.claude/settings.json")"
"$install" "$d" --no-rules --no-githooks >/dev/null 2>&1
assert_eq "merge is idempotent" "2" "$(jq '[.hooks.Stop[0].hooks[]] | length' "$d/.claude/settings.json")"
}
par d g_d

g_e() {
e="$TMPROOT/e"; mk "$e"
json="$("$install" "$e" --dry-run 2>/dev/null)"; assert_rc "dry run ok" 0 $?
assert_eq "dry run flag in JSON" "true" "$(jq -r '.dry_run' <<<"$json")"
assert_eq "dry run lists files as create" "true" "$(jq -r '[.files[].status] | all(. == "create")' <<<"$json")"
assert_eq "dry run reports settings merge" "create" "$(jq -r '.settings.status' <<<"$json")"
[ -e "$e/scripts" ] || [ -e "$e/.claude" ] || [ -e "$e/.githooks" ] && bad "dry run writes nothing" "found files" || ok
assert_eq "dry run leaves hooksPath alone" "" "$(git -C "$e" config --local --get core.hooksPath || true)"
json="$("$install" "$e" 2>/dev/null)"
assert_eq "stdout is one JSON object" "object" "$(jq -r 'type' <<<"$json")"
assert_eq "second run reports same" "true" "$(jq -r '[.files[].status] | all(. == "same")' <<<"$("$install" "$e" 2>/dev/null)")"
}
par e g_e

g_f() {
f="$TMPROOT/f"; mk "$f"
"$install" "$f" --no-post-git --no-doc --no-githooks >/dev/null 2>&1
assert_not_contains "no-post-git leaves the hook out" "$(cat "$f/.claude/settings.json")" "post-git-check.sh"
[ -e "$f/CLAUDE.md" ] && bad "no-doc writes no doc" "CLAUDE.md exists" || ok
"$install" "$f" --no-githooks --agent-hooks approval-gate,research-ref >/dev/null 2>&1
assert_contains "explicit group registered" "$(cat "$f/.claude/settings.json")" "git-approval-guard.sh"
assert_contains "session group registered" "$(jq -c '.hooks.SessionStart' "$f/.claude/settings.json")" "adapters/claude/research-ref.sh"

assert_eq "add-on hooks have timeouts" "true" "$(jq -r '[.hooks[][].hooks[] | .timeout | type == "number"] | all' "$f/.claude/settings.json")"
}
par f g_f

g_g() {
g="$TMPROOT/g"; mk "$g"
git -C "$g" config --local core.hooksPath custom-hooks
json="$("$install" "$g" 2>/dev/null)"
assert_eq "foreign hooksPath kept" "custom-hooks" "$(git -C "$g" config --local core.hooksPath)"
assert_eq "foreign hooksPath reported" "foreign" "$(jq -r '.git_hooks.status' <<<"$json")"
}
par g g_g

g_h() {
h="$TMPROOT/h"; mk "$h"
mkdir -p "$h/.claude"; printf '{ not json' > "$h/.claude/settings.json"
json="$("$install" "$h" --no-githooks 2>/dev/null)"; assert_rc "invalid settings does not abort" 0 $?
assert_eq "invalid settings reported" "invalid" "$(jq -r '.settings.status' <<<"$json")"
assert_eq "invalid settings left untouched" "{ not json" "$(cat "$h/.claude/settings.json")"
}
par h g_h

g_k() {
k="$TMPROOT/k"; mk "$k"
printf 'one\n' > "$TMPROOT/src-a.txt"; printf '#!/bin/sh\n' > "$TMPROOT/src-b.sh"; chmod +x "$TMPROOT/src-b.sh"
json="$("$install" "$k" --copy "$TMPROOT/src-a.txt" docs/a.txt --copy "$TMPROOT/src-b.sh" scripts/b.sh 2>/dev/null)"; assert_rc "copy-only ok" 0 $?
assert_eq "copy-only writes the listed files" "one" "$(cat "$k/docs/a.txt")"
[ -x "$k/scripts/b.sh" ] && ok || bad "copy keeps the executable bit"
for bad_dest in ../out.txt a/../../out.txt /abs/out.txt; do
  "$install" "$k" --copy "$TMPROOT/src-a.txt" "$bad_dest" >/dev/null 2>&1; assert_rc "copy dest $bad_dest refused" 2 $?
done
[ ! -x "$k/docs/a.txt" ] && ok || bad "copy leaves plain files non-executable"
assert_eq "copy-only reports create and the source" "create $TMPROOT/src-a.txt" "$(jq -r '.files[0] | .status + " " + .src' <<<"$json")"
[ -e "$k/scripts/clean-code" ] || [ -e "$k/.claude" ] || [ -e "$k/.githooks" ] && bad "copy-only installs nothing else" "extra files" || ok
assert_eq "copy-only leaves hooksPath alone" "" "$(git -C "$k" config --local --get core.hooksPath || true)"
printf 'two\n' > "$TMPROOT/src-a.txt"
json="$("$install" "$k" --copy "$TMPROOT/src-a.txt" docs/a.txt 2>/dev/null)"
assert_eq "differing copy is kept" "differs one" "$(jq -r '.files[0].status' <<<"$json") $(cat "$k/docs/a.txt")"
json="$("$install" "$k" --copy "$TMPROOT/src-a.txt" docs/a.txt --overwrite docs/a.txt 2>/dev/null)"
assert_eq "--overwrite replaces the named file" "overwrite two" "$(jq -r '.files[0].status' <<<"$json") $(cat "$k/docs/a.txt")"
json="$("$install" "$k" --dry-run --copy "$TMPROOT/src-a.txt" docs/new.txt 2>/dev/null)"
[ -e "$k/docs/new.txt" ] && bad "copy dry run writes nothing" || ok
"$install" "$k" --copy only-one-arg >/dev/null 2>&1; assert_rc "--copy needs two arguments" 2 $?
}
par k g_k

g_pack() {
. "$here/fixtures.sh"
pack="$TMPROOT/consumer-pack"
make_tool_pack "$pack"
[ ! -e "$pack/development" ] && ok || bad "pack fixture has no development/ tree"
t="$TMPROOT/pack-target"; mk "$t"
pack_install="$pack/repo/setup-repo/scripts/install.sh"
json="$("$pack_install" "$t" --no-githooks 2>/dev/null)"; assert_rc "install from setup-repo+shared pack ok" 0 $?
[ -f "$t/.ai/rules/ban-comments.md" ] && ok || bad "pack install writes rules"
[ -f "$t/scripts/clean-code/check-clean-code.sh" ] && ok || bad "pack install writes scripts"
assert_eq "pack install JSON names the target" "$t" "$(jq -r .target <<<"$json")"
help="$("$pack_install" -h 2>/dev/null || true)"
for flag in --force --no-agent-hooks --agent-hooks --no-post-git --no-githooks --no-rules --no-claude-link --no-doc --dry-run --copy --overwrite; do
  assert_contains "help lists $flag" "$help" "$flag"
done
}
par pack g_pack

g_contract() {
c="$TMPROOT/contract"; mk "$c"
json="$("$install" "$c" --no-githooks --dry-run 2>/dev/null)"; assert_rc "contract dry-run ok" 0 $?
assert_eq "contract keys" "claude_link doc dry_run files git_hooks linters settings target" "$(jq -r 'keys | join(" ")' <<<"$json")"
assert_eq "contract file row keys" "path src status" "$(jq -r '.files[0] | keys | sort | join(" ")' <<<"$json")"
assert_eq "bootstrap core flags dry-run" "true" "$(jq -r .dry_run <<<"$("$install" "$c" --no-agent-hooks --no-doc --no-githooks --dry-run 2>/dev/null)")"
}
par contract g_contract

finish
