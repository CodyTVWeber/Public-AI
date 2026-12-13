#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/fixtures.sh"
new_tmp
unset PUBLIC_AI_DIR

clone="$TMPROOT/clone"; mkdir -p "$clone"; clone="$(cd "$clone" && pwd -P)"
CORE="write-plan align implement review watch plan-implement-review-watch apirvwdm plan-implement-review verify-change request deploy monitor review-plan review-logic review-non-happy-logic review-tests review-security review-data review-ui review-dependencies review-infra review-concurrency review-code-quality review-proof"
ALIASES="pirw ir irw rw pi pir review-watch implement-review implement-review-watch plan-implement plan verify vw apir apirw apirvw rapir rapirw rapirvw rapirwdm rapirvwdm pirvw pirvwdm code-review"
fake_clone "$clone" $CORE $ALIASES check-work setup-repo
links_of() { jq -r '[.steps[] | select(.id == "skills") | .reason] | join(" ")' <<<"$1"; }
linked() { (cd "$1/.ai/skills" 2>/dev/null && ls | tr '\n' ' ' | sed 's/ $//'); }
sorted() { printf '%s\n' $1 | sort | tr '\n' ' ' | sed 's/ $//'; }
apply() { apply_from_clone "$@"; }

g_default() {
a="$TMPROOT/default"; go_bare "$a"
apply "$a" >/dev/null
assert_eq "default set is the core and support skills" "$(sorted "$CORE")" "$(linked "$a")"
}
par default g_default

g_aliases() {
b="$TMPROOT/aliases"; go_bare "$b"
apply "$b" --skills core+aliases >/dev/null
assert_eq "core+aliases adds the aliases" "$(sorted "$CORE $ALIASES")" "$(linked "$b")"
}
par aliases g_aliases

g_all() {
c="$TMPROOT/all"; go_bare "$c"
apply "$c" --skills all >/dev/null
assert_eq "all links every skill with a SKILL.md" "$(sorted "$CORE $ALIASES check-work setup-repo")" "$(linked "$c")"
}
par all g_all

g_none() {
d="$TMPROOT/none"; go_bare "$d"
json="$(apply "$d" --skills none)"
assert_eq "none has no skills step" "" "$(step_action "$json" skills)"
[ -d "$d/.ai/skills" ] || [ -d "$d/.claude/skills" ] || [ -d "$d/.agents/skills" ] || [ -d "$d/.cursor/skills" ] && bad "none links nothing" || ok
}
par none g_none

g_list() {
e="$TMPROOT/list"; go_bare "$e"
apply "$e" --skills review,check-work >/dev/null
assert_eq "explicit list links exactly those" "check-work review" "$(linked "$e")"
"$BOOTSTRAP" "$e" --skills 'Bad Name' >/dev/null 2>&1; assert_rc "invalid set is usage" 2 $?
}
par list g_list

ASSISTANT="email-style outline-output presentation process-recording calendar-facts event-prep payments weekend-list inbox-triage morning-brief explain-steps"
ASSISTANT_RULES="conversation/teaching-mode.md conversation/external-system-writes.md density.md frustration-fix-agent.md"
pa="$TMPROOT/pa-clone"; mkdir -p "$pa"; pa="$(cd "$pa" && pwd -P)"
fake_clone "$pa" $CORE $ASSISTANT check-work
g_assistant() {
s="$TMPROOT/assistant"; go_bare "$s"
"$BOOTSTRAP" "$s" --apply --yes --skills-from "$pa" --skills assistant >/dev/null 2>&1
assert_eq "assistant links exactly its 11 skills" "$(sorted "$ASSISTANT")" "$(linked "$s")"
for rule in $ASSISTANT_RULES; do
  [ -f "$s/.claude/rules/$rule" ] && ok || bad "assistant rule installed: $rule"
done
json="$("$BOOTSTRAP" "$s" --plan --skills-from "$pa" --skills assistant --without rules 2>/dev/null)"
assert_eq "assistant without rules is a manual step" "manual" "$(step_action "$json" skills:assistant-rules)"
json="$("$BOOTSTRAP" "$s" --plan --skills-from "$pa" --skills assistant 2>/dev/null)"
assert_eq "assistant with rules adds no rules step" "" "$(step_action "$json" skills:assistant-rules)"
}
par assistant g_assistant

g_excl() {
x="$TMPROOT/excludes"; go_bare "$x"
mkdir -p "$x/.claude/skills/team-skill"; printf 'x\n' > "$x/.claude/skills/team-skill/SKILL.md"
apply "$x" >/dev/null
assert_contains "team skill stays visible to git" "$(git -C "$x" status --porcelain --untracked-files=all)" ".claude/skills/team-skill/SKILL.md"
assert_not_contains "created links are hidden" "$(git -C "$x" status --porcelain --untracked-files=all)" ".claude/skills/review"
assert_eq "one entry per link" "$(wc -w <<<"$CORE" | tr -d " ")" "$(grep -c '^\.claude/skills/' "$x/.git/info/exclude")"
assert_eq "one agents entry per link" "$(wc -w <<<"$CORE" | tr -d " ")" "$(grep -c '^\.agents/skills/' "$x/.git/info/exclude")"
assert_eq "one cursor entry per link" "$(wc -w <<<"$CORE" | tr -d " ")" "$(grep -c '^\.cursor/skills/' "$x/.git/info/exclude")"
assert_eq "one neutral entry per link" "$(wc -w <<<"$CORE" | tr -d " ")" "$(grep -c '^\.ai/skills/' "$x/.git/info/exclude")"
before="$(cat "$x/.git/info/exclude")"
apply "$x" >/dev/null
assert_eq "exclude entries are idempotent" "$before" "$(cat "$x/.git/info/exclude")"
rm "$x/.claude/skills/watch"
apply "$x" --skills review >/dev/null
assert_not_contains "entry of a removed link is cleaned" "$(cat "$x/.git/info/exclude")" ".claude/skills/watch"
assert_contains "entry of a surviving link stays" "$(cat "$x/.git/info/exclude")" ".claude/skills/implement"
printf '# mine\n.claude/skills/\n' >> "$x/.git/info/exclude"
apply "$x" >/dev/null
assert_not_contains "legacy directory entry is dropped" "$(grep -x '.claude/skills/' "$x/.git/info/exclude")" ".claude/skills/"
assert_contains "user lines kept" "$(cat "$x/.git/info/exclude")" "# mine"
}
par excl g_excl

g_nosource() {
n="$TMPROOT/nosource"; go_bare "$n"
fakehome="$TMPROOT/fakehome"; legacy="$fakehome/code/Public-AI"
mkdir -p "$legacy"; cp -R "$clone/development" "$legacy/development"
json="$(HOME="$fakehome" "$BOOTSTRAP" "$n" --plan 2>/dev/null)"
assert_eq "no source is a manual skills step" "manual" "$(step_action "$json" skills)"
assert_contains "step says how to set the source" "$(links_of "$json")" "PUBLIC_AI_DIR"
assert_contains "step names --skills-from" "$(links_of "$json")" "--skills-from"
json="$(HOME="$fakehome" PUBLIC_AI_DIR="$clone" "$BOOTSTRAP" "$n" --plan 2>/dev/null)"
assert_eq "PUBLIC_AI_DIR supplies the source" "create" "$(step_action "$json" skills)"
HOME="$fakehome" "$LINK" "$n" >/dev/null 2>&1; assert_rc "link-skills has no home default" 3 $?
HOME="$fakehome" PUBLIC_AI_DIR="$clone" "$LINK" "$n" >/dev/null 2>&1; assert_rc "link-skills reads PUBLIC_AI_DIR" 0 $?

det="$(HOME="$fakehome" "$DETECT" "$n" 2>/dev/null)"
assert_eq "detect recommends no skills without a source" "--skills none" "$(jq -r '.recommend.flags[] | select(.flag | startswith("--skills")) | .flag' <<<"$det")"
det="$(HOME="$fakehome" PUBLIC_AI_DIR="$clone" "$DETECT" "$n" 2>/dev/null)"
assert_eq "detect recommends core with a source" "--skills core" "$(jq -r '.recommend.flags[] | select(.flag | startswith("--skills")) | .flag' <<<"$det")"
assert_contains "recommendation names the aliases opt-in" "$(jq -r '.recommend.flags[] | select(.flag | startswith("--skills")) | .reason' <<<"$det")" "core+aliases"
}
par nosource g_nosource

g_nested() {
nest="$TMPROOT/nested"; mkdir -p "$nest"; nest="$(cd "$nest" && pwd -P)"
fake_clone "$nest" flat
mkdir -p "$nest/development/grp/sub/alpha" "$nest/development/grp/beta" "$nest/development/grp/assets/decoy"
printf -- "---\nname: alpha\n---\n" > "$nest/development/grp/sub/alpha/SKILL.md"
printf -- "---\nname: beta\n---\n" > "$nest/development/grp/beta/SKILL.md"
printf -- "decoy\n" > "$nest/development/grp/assets/decoy/SKILL.md"
g="$TMPROOT/nested-all"; go_bare "$g"
"$BOOTSTRAP" "$g" --apply --yes --skills-from "$nest" --skills all >/dev/null 2>&1
assert_eq "all finds skills at any depth, skips assets" "alpha beta flat" "$(linked "$g")"
assert_eq "nested link targets the skill dir" "$nest/development/grp/sub/alpha" "$(readlink "$g/.ai/skills/alpha")"
h="$TMPROOT/nested-list"; go_bare "$h"
"$BOOTSTRAP" "$h" --apply --yes --skills-from "$nest" --skills beta,alpha >/dev/null 2>&1
assert_eq "named nested skills link by name" "alpha beta" "$(linked "$h")"
}
par nested g_nested

g_rename() {
ren="$TMPROOT/ren-clone"; mkdir -p "$ren"; ren="$(cd "$ren" && pwd -P)"
fake_clone "$ren" $CORE
mkdir -p "$ren/development/understand/scout" "$ren/development/plan/discover"
printf -- "---\nname: scout\n---\n" > "$ren/development/understand/scout/SKILL.md"
printf -- "---\nname: discover\n---\n" > "$ren/development/plan/discover/SKILL.md"
seed_scouts() {
  go_bare "$1"; mkdir -p "$1/.ai/skills" "$1/.claude/skills"
  ln -s "$ren/development/understand/discover" "$1/.ai/skills/discover"
  ln -s ../../.ai/skills/discover "$1/.claude/skills/discover"
}
r="$TMPROOT/rename"; seed_scouts "$r"
json="$("$BOOTSTRAP" "$r" --plan --skills-from "$ren" 2>/dev/null)"
assert_eq "old scouts link without --upgrade is manual" "manual" "$(step_action "$json" skills-rename:discover)"
err="$("$BOOTSTRAP" "$r" --apply --yes --upgrade --skills-from "$ren" 2>&1 >/dev/null)"
assert_eq "upgrade links scout" "$ren/development/understand/scout" "$(readlink "$r/.ai/skills/scout")"
[ -L "$r/.ai/skills/discover" ] || [ -L "$r/.claude/skills/discover" ] || [ -L "$r/.agents/skills/discover" ] || [ -L "$r/.cursor/skills/discover" ] && bad "upgrade removes the old discover links" || ok
assert_contains "upgrade prints the re-run notice" "$err" "discover skill (parallel scouts) is now scout"
assert_not_contains "scout link is hidden" "$(git -C "$r" status --porcelain --untracked-files=all)" ".ai/skills/scout"
r2="$TMPROOT/rename-all"; seed_scouts "$r2"
"$BOOTSTRAP" "$r2" --apply --yes --upgrade --skills-from "$ren" --skills all >/dev/null 2>&1
assert_eq "upgrade repoints discover at the new skill" "$ren/development/plan/discover" "$(readlink "$r2/.ai/skills/discover")"
assert_eq "upgrade also links scout" "$ren/development/understand/scout" "$(readlink "$r2/.ai/skills/scout")"
}
par rename g_rename

finish
