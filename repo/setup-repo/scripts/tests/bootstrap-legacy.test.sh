#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/fixtures.sh"
new_tmp
unset PUBLIC_AI_DIR

tool="$TMPROOT/tool"; mkdir -p "$tool"
cp -R "$here/../.." "$tool/setup-repo"
rm -rf "$tool/setup-repo/scripts/tests"
git -C "$tool" init -q; git -C "$tool" config user.name t; git -C "$tool" config user.email t.example
git -C "$tool" add -- .; git -C "$tool" commit -qm tool
BS="$tool/setup-repo/scripts/bootstrap.sh"; VR="$tool/setup-repo/scripts/verify-repo.sh"
hash_of() { shasum -a 256 "$1" | cut -d' ' -f1; }
apply() { apply_skills_none "$@"; }
cmds() { jq -c '[.hooks[][].hooks[].command]' "$1/.claude/settings.json"; }

seed_old() {
  local t="$1" guard="$1/scripts/clean-code/claude-pre-tool-guard.sh" p='"$CLAUDE_PROJECT_DIR"/scripts/clean-code/'
  go_bare "$t"
  apply "$t" "${@:2}" >/dev/null
  printf '#!/usr/bin/env bash\nexit 0\n' > "$guard"; chmod +x "$guard"
  rm "$t/.claude/rules"; mv "$t/.ai/rules" "$t/.claude/rules"
  jq --arg h "$(hash_of "$guard")" '.features |= (map(select(. != "claude-link")) | map(if . == "agent-hooks" then "claude-hooks" else . end))
    | .files |= with_entries(.key |= sub("^\\.ai/rules/"; ".claude/rules/"))
    | .files["scripts/clean-code/claude-pre-tool-guard.sh"] = {hash: $h, source: "repo/setup-repo/assets/scripts/claude-pre-tool-guard.sh"}' \
    "$t/.ai/guardrails.json" > "$t/.claude/ai-guardrails.json"
  rm "$t/.ai/guardrails.json"
  if [ -d "$t/.ai/skills" ]; then
    for link in "$t"/.ai/skills/*; do rm "$t/.claude/skills/$(basename "$link")"; mv "$link" "$t/.claude/skills/"; done
  fi
  rm -rf "$t/.ai"
  jq -n --arg p "$p" '{hooks: {
    PreToolUse: [{matcher: "Bash", hooks: [{type: "command", command: ($p + "claude-pre-tool-guard.sh"), timeout: 20}]}],
    PostToolUse: [{matcher: "Write|Edit", hooks: [{type: "command", command: ($p + "lint-docs.sh --hook"), timeout: 10}]},
      {matcher: "Write|Edit|MultiEdit", hooks: [{type: "command", command: ($p + "code-quality-check.sh --hook"), timeout: 20}]},
      {matcher: "Bash", hooks: [{type: "command", command: "echo mine"}, {type: "command", command: ($p + "post-git-check.sh"), timeout: 20}]}],
    Stop: [{hooks: [{type: "command", command: ($p + "code-quality-check.sh --stop-hook"), timeout: 60}]}]}}' > "$t/.claude/settings.json"
  rm -rf "$t/scripts/clean-code/adapters" "$t/scripts/clean-code/cleancode/adapters"
  git -C "$t" add -A; git -C "$t" -c core.hooksPath=/dev/null commit -qm "old install"
}

g_skills() {
clone="$TMPROOT/clone"; mkdir -p "$clone"; clone="$(cd "$clone" && pwd -P)"
fake_clone "$clone" review check-work
e="$TMPROOT/old-skills"; seed_old "$e" --skills-from "$clone" --skills review,check-work
assert_eq "seeded an old direct skill link" "$clone/development/review" "$(readlink "$e/.claude/skills/review")"
assert_contains "detect-repo lists the old skill links" "$("$DETECT" "$e" 2>/dev/null | jq -r '.legacy_install | join(" ")')" "skill links in .claude/skills point at the clone"
plan="$("$BS" "$e" --plan --skills-from "$clone" --skills review,check-work 2>/dev/null)"
assert_eq "plan without --upgrade flags the old skill link" "manual" "$(jq -r '.steps[] | select(.id == "skills-claude:review") | .action' <<<"$plan")"
"$BS" "$e" --apply --yes --skills-from "$clone" --skills review,check-work --upgrade >/dev/null 2>&1; assert_rc "skills upgrade ok" 0 $?
assert_eq "neutral skill link points at the clone" "$clone/development/review" "$(readlink "$e/.ai/skills/review")"
assert_eq "claude skill link goes through .ai" "../../.ai/skills/review" "$(readlink "$e/.claude/skills/review")"
assert_contains "exclude lists the neutral link" "$(cat "$e/.git/info/exclude")" ".ai/skills/review"
assert_contains "exclude still lists the claude link" "$(cat "$e/.git/info/exclude")" ".claude/skills/review"
"$VR" "$e" >/dev/null 2>&1; assert_rc "verify after skills upgrade" 0 $?
}
par skills g_skills

seed_old "$TMPROOT/tpl-old"

g_old() {
a="$TMPROOT/old"; cp -R "$TMPROOT/tpl-old" "$a"
json="$("$VR" "$a" 2>/dev/null)"; assert_rc "verify flags the old-name install" 1 $?
assert_eq "names check fails" "fail" "$(status_of "$json" names)"
assert_contains "names check says what to run" "$(jq -r '.checks[] | select(.id == "names") | .detail' <<<"$json")" "--upgrade"
profile="$("$DETECT" "$a" 2>/dev/null)"
assert_contains "detect-repo lists the old guard" "$(jq -r '.legacy_install | join(" ")' <<<"$profile")" "claude-pre-tool-guard.sh is now"
assert_contains "detect-repo lists the old feature" "$(jq -r '.legacy_install | join(" ")' <<<"$profile")" "claude-hooks"
assert_contains "detect-repo lists the old rules dir" "$(jq -r '.legacy_install | join(" ")' <<<"$profile")" ".claude/rules is now .ai/rules"
assert_contains "detect-repo lists the old record" "$(jq -r '.legacy_install | join(" ")' <<<"$profile")" ".claude/ai-guardrails.json is now .ai/guardrails.json"
assert_contains "detect-repo notes the rerun" "$(jq -r '.recommend.notes | join(" ")' <<<"$profile")" "--upgrade"

plan="$("$BS" "$a" --plan --skills none 2>"$TMPROOT/plan.err")"
assert_eq "plan without --upgrade only flags the guard" "manual" "$(jq -r '.steps[] | select(.id == "legacy:scripts/clean-code/claude-pre-tool-guard.sh") | .action' <<<"$plan")"
assert_eq "plan without --upgrade only flags the settings" "manual" "$(jq -r '.steps[] | select(.id == "legacy-hooks") | .action' <<<"$plan")"
assert_contains "plan prints the rerun notice" "$(cat "$TMPROOT/plan.err")" "re-run bootstrap.sh <target> --upgrade"
assert_contains "plan note names the old install" "$(jq -r '.notes | join(" ")' <<<"$plan")" "old-name install"
"$BS" "$a" --apply --yes --skills none >/dev/null 2>&1
assert_eq "plan without --upgrade only flags the rules dir" "manual" "$(jq -r '.steps[] | select(.id == "legacy-rules") | .action' <<<"$plan")"
assert_eq "plan without --upgrade only flags the claude link" "manual" "$(jq -r '.steps[] | select(.id == "claude-link") | .action' <<<"$plan")"
assert_eq "plan without --upgrade only flags the record" "manual" "$(jq -r '.steps[] | select(.id == "legacy-record") | .action' <<<"$plan")"
assert_eq "plain apply leaves the old guard" "true" "$([ -e "$a/scripts/clean-code/claude-pre-tool-guard.sh" ] && echo true || echo false)"
assert_not_contains "plain apply does not duplicate hooks" "$(cmds "$a")" "adapters/claude/push-mr-guard.sh"

"$BS" "$a" --apply --yes --skills none --upgrade >/dev/null 2>"$TMPROOT/up.err"; assert_rc "upgrade ok" 0 $?
assert_contains "upgrade prints the rerun notice" "$(cat "$TMPROOT/up.err")" "--upgrade"
[ ! -e "$a/scripts/clean-code/claude-pre-tool-guard.sh" ] && ok || bad "unchanged old guard removed"
[ -x "$a/scripts/clean-code/push-mr-guard.sh" ] && ok || bad "new guard installed"
[ -x "$a/scripts/clean-code/adapters/claude/push-mr-guard.sh" ] && ok || bad "adapter installed"
assert_not_contains "settings hold no old guard" "$(cmds "$a")" "claude-pre-tool-guard.sh"
assert_not_contains "settings hold no unadapted analyzer" "$(cmds "$a")" 'scripts/clean-code/code-quality-check.sh'
assert_contains "settings point at the adapter guard" "$(cmds "$a")" 'scripts/clean-code/adapters/claude/push-mr-guard.sh'
assert_contains "settings keep the user hook" "$(cmds "$a")" 'echo mine'
assert_eq "no hook registered twice" "$(cmds "$a" | jq -c 'sort')" "$(cmds "$a" | jq -c 'unique')"
assert_eq "timeouts survive the rewrite" "20" "$(jq -r '.hooks.PreToolUse[].hooks[] | select(.command | endswith("push-mr-guard.sh")) | .timeout' "$a/.claude/settings.json")"
assert_eq "record uses the new feature name" "agent-hooks" "$(jq -r '.features[] | select(. == "agent-hooks" or . == "claude-hooks")' "$a/.ai/guardrails.json")"
assert_eq "record drops the removed file" "false" "$(jq -r '.files | has("scripts/clean-code/claude-pre-tool-guard.sh")' "$a/.ai/guardrails.json")"
assert_eq "record lists the new guard" "true" "$(jq -r '.files | has("scripts/clean-code/push-mr-guard.sh")' "$a/.ai/guardrails.json")"
assert_eq "rules dir became a link" "../.ai/rules" "$(readlink "$a/.claude/rules")"
[ -f "$a/.ai/rules/clean-code.md" ] && ok || bad "rules installed in .ai/rules"
[ -e "$a/.claude/ai-guardrails.json" ] && bad "old record removed" || ok
assert_eq "record moved" "true" "$([ -f "$a/.ai/guardrails.json" ] && echo true || echo false)"
assert_eq "record lists the neutral rule" "true" "$(jq -r '.files | has(".ai/rules/clean-code.md")' "$a/.ai/guardrails.json")"
assert_eq "record drops the old rule path" "false" "$(jq -r '.files | has(".claude/rules/clean-code.md")' "$a/.ai/guardrails.json")"
assert_eq "record gains the claude-link feature" "true" "$(jq -r '.features | index("claude-link") != null' "$a/.ai/guardrails.json")"
json="$("$VR" "$a" 2>/dev/null)"; assert_rc "verify after upgrade" 0 $?
assert_eq "claude-link check passes" "pass" "$(status_of "$json" claude-link)"
assert_eq "names check passes" "pass" "$(status_of "$json" names)"
assert_eq "legacy_install is empty" "0" "$("$DETECT" "$a" 2>/dev/null | jq '.legacy_install | length')"
out="$("$BS" "$a" --apply --yes --skills none --upgrade 2>/dev/null)"
assert_eq "second upgrade writes nothing" "" "$(jq -r '[.steps[] | select(.action == "create" or .action == "merge") | .id] | join(" ")' <<<"$out")"
}
par old g_old

g_edited() {
b="$TMPROOT/old-edited"; cp -R "$TMPROOT/tpl-old" "$b"
printf '# my change\n' >> "$b/scripts/clean-code/claude-pre-tool-guard.sh"
out="$("$BS" "$b" --apply --yes --skills none --upgrade 2>/dev/null)"
assert_eq "locally edited old guard is kept" "true" "$([ -e "$b/scripts/clean-code/claude-pre-tool-guard.sh" ] && echo true || echo false)"
assert_eq "edited old guard is a manual step" "manual" "$(jq -r '.steps[] | select(.id == "legacy:scripts/clean-code/claude-pre-tool-guard.sh") | .action' <<<"$out")"
assert_not_contains "settings still migrate" "$(cmds "$b")" "claude-pre-tool-guard.sh"
}
par edited g_edited

g_team() {
d="$TMPROOT/old-team-rule"; cp -R "$TMPROOT/tpl-old" "$d"
printf 'team\n' > "$d/.claude/rules/team.md"
out="$("$BS" "$d" --apply --yes --skills none --upgrade 2>/dev/null)"
assert_eq "foreign rule file refuses the migration" "manual" "$(jq -r '.steps[] | select(.id == "legacy-rules") | .action' <<<"$out")"
assert_eq "team rule kept" "team" "$(cat "$d/.claude/rules/team.md")"
assert_eq "rules dir stays a real directory" "false" "$([ -L "$d/.claude/rules" ] && echo true || echo false)"
assert_eq "rules still land in .ai/rules" "true" "$([ -f "$d/.ai/rules/clean-code.md" ] && echo true || echo false)"
assert_eq "link step reports the conflict" "manual" "$(jq -r '.steps[] | select(.id == "claude-link") | .action' <<<"$out")"
}
par team g_team

g_flag() {
c="$TMPROOT/renamed-flag"; go_bare "$c"
"$BS" "$c" --plan --with claude-hooks >/dev/null 2>"$TMPROOT/flag.err"; assert_rc "old feature name is refused" 2 $?
assert_contains "refusal names the new feature" "$(cat "$TMPROOT/flag.err")" "agent-hooks"
}
par flag g_flag

finish
