#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../test-lib.sh"
new_tmp
cd "$TMPROOT"

guard="$here/../guard/git-approval-guard.sh"

decision() {
  local out rc
  out="$("$guard" ${2:+--cwd "$2"} --command "$1" 2>/dev/null)"; rc=$?
  case "$rc" in 0|1|3) ;; *) echo "error"; return ;; esac
  [ -z "$out" ] && { echo "none"; return; }
  printf '%s' "${out%%$'\n'*}"
}
reason() { "$guard" ${2:+--cwd "$2"} --command "$1" 2>/dev/null | tail -n +2; }
expect() { assert_eq "$2 :: $1" "$1" "$(decision "$2")"; }
expect_cwd() { assert_eq "$3 @ $2 :: $1" "$1" "$(decision "$2" "$3")"; }

on_branch() {
  local dir="$1" branch="$2"
  new_repo "$dir"
  git -C "$dir" checkout -q -b "$branch"
}

feat="$TMPROOT/feat"; on_branch "$feat" feature-x
mainr="$TMPROOT/onmain"; on_branch "$mainr" main

expect none 'ls -la'
expect none 'git status'
expect none 'git log --oneline | head -5'
expect none 'git diff --staged'
expect none 'echo "git push is next"'

expect allow 'git commit -m "x"'
expect_cwd ask 'git push' "$mainr"
expect_cwd ask 'git push origin' "$mainr"
expect_cwd ask 'git push origin HEAD' "$mainr"
expect_cwd ask 'git push -u origin HEAD' "$mainr"
expect_cwd allow 'git push' "$feat"
expect_cwd allow 'git push origin' "$feat"
expect_cwd allow 'git push origin HEAD' "$feat"
expect_cwd allow 'git push -u origin HEAD' "$feat"
expect ask 'git push origin main'
expect ask 'git push origin HEAD:main'
expect allow 'git push origin feature-x'
expect ask 'git -C some/dir push'
expect allow 'git --no-pager commit -am msg'
expect allow 'git -c user.name=x commit -m y'
expect_cwd allow 'env X=1 git push' "$feat"
expect allow 'FOO=bar git commit -m x'
expect_cwd allow 'sh -c "git push"' "$feat"
expect ask 'bash -lc "cd d && git commit -m y"'
expect allow 'git add -A && git commit -m x'
expect_cwd allow 'git add . ; git push' "$feat"
expect_cwd allow 'ls | git push' "$feat"
expect ask 'echo `git push`'
expect ask 'echo $(git commit -m x)'
expect_cwd allow 'sudo -u someone git push' "$feat"
expect_cwd allow 'timeout 5 git push' "$feat"
expect ask 'git push --force origin main'
expect ask 'git commit -m "unterminated'
expect allow '/usr/bin/git commit -m x'
expect_cwd allow 'if true; then git push; fi' "$feat"
expect allow 'git commit -m "$(cat <<'"'"'EOF'"'"'
note with git push inside the message
EOF
)"'
expect ask 'bash <<EOF
git push
EOF'
expect ask 'git merge feature'
expect ask '/usr/bin/GIT push'
expect ask 'find . -maxdepth 0 -exec git push \;'

assert_contains "reason names forge merge" "$(reason 'gh pr merge 1')" "Forge write"
assert_contains "reason reminds merge gate" "$(reason 'gh pr merge 1')" "Merge is the approval gate"
assert_contains "reason names default branch push" "$(reason 'git push origin main')" "default branch"
assert_contains "reason names current default push" "$(reason 'git push' "$mainr")" "default branch"
assert_not_contains "clean commit does not ask" "$(reason 'git commit -m x')" "Approval gate"

expect deny 'git commit --no-verify -m x'
expect deny 'git commit -n -m x'
expect deny 'git commit -nm x'
expect deny 'git commit -anm x'
expect deny 'git push --no-verify'
expect deny 'git push --no-ver origin main'
expect deny 'git -c core.hooksPath=/dev/null commit -m x'
expect deny 'CLEAN_CODE_SKIP=1 git push'
expect deny 'CLEAN_CODE_SKIP=yes git commit -m x'
expect deny 'SKIP=lint git commit -m x'
expect deny 'HUSKY=0 git commit -m x'
expect deny 'export CLEAN_CODE_SKIP=1; git push'
expect deny 'env CLEAN_CODE_SKIP=1 git push'
expect deny 'sh -c "CLEAN_CODE_SKIP=1 git push"'
expect_cwd allow 'CLEAN_CODE_SKIP=0 git push' "$feat"
expect allow 'git commit -m "fix -n handling"'
expect_cwd allow 'git push -n' "$feat"
expect allow 'git commit -am "x --no-verify"'

repo="$TMPROOT/repo"
on_branch "$repo" feature-x
git -C "$repo" config alias.ci commit
git -C "$repo" config alias.sendit '!git push'
assert_eq "alias to commit allowed" allow "$("$guard" --cwd "$repo" --command 'git ci -m x' | head -1)"
assert_eq "shell alias to push allowed" allow "$("$guard" --cwd "$repo" --command 'git sendit' | head -1)"

"$guard" --command 'gh pr merge 1' >/dev/null; assert_rc "ask exits 3" 3 $?
"$guard" --command 'git push --no-verify' >/dev/null; assert_rc "deny exits 1" 1 $?
"$guard" --command 'ls' >/dev/null; assert_rc "none exits 0" 0 $?
assert_eq "unparsed flag asks on a push" ask "$("$guard" --unparsed --command 'git push' | head -1)"
"$guard" >/dev/null 2>&1; assert_rc "missing --command is usage" 2 $?
out="$("$guard" --bogus 2>&1)"; assert_rc "bad flag" 2 $?
out="$("$guard" --help)"; assert_rc "help" 0 $?
assert_contains "help documents the script limit" "$out" "Makefile"

low="$TMPROOT/lowrisk"; on_branch "$low" feature-x
printf 'risk: low\n' > "$low/.mr-size"
lowmain="$TMPROOT/lowmain"; on_branch "$lowmain" main
printf 'risk: low\n' > "$lowmain/.mr-size"
none="$TMPROOT/norisk"; on_branch "$none" feature-x
printf 'risk: none\n' > "$none/.mr-size"
nonemain="$TMPROOT/nonemain"; on_branch "$nonemain" main
printf 'risk: none\n' > "$nonemain/.mr-size"
hi="$TMPROOT/highrisk"; on_branch "$hi" feature-x
hi_main="$TMPROOT/highmain"; on_branch "$hi_main" main
in_repo() { local out; out="$("$guard" --cwd "$1" --command "$2")"; printf '%s' "${out%%$'\n'*}" | sed 's/^$/none/'; }
assert_eq "low-risk commit allowed" "allow" "$(in_repo "$low" "git commit -m x")"
assert_eq "low-risk feature push allowed" "allow" "$(in_repo "$low" "git push origin feature-x")"
assert_eq "low-risk bare push on feature allowed" "allow" "$(in_repo "$low" "git push")"
assert_eq "low-risk bare push on main asks" "ask" "$(in_repo "$lowmain" "git push")"
assert_eq "low-risk HEAD push on main asks" "ask" "$(in_repo "$lowmain" "git push origin HEAD")"
assert_eq "low-risk default push asks" "ask" "$(in_repo "$low" "git push origin main")"
assert_eq "low-risk merge allowed" "allow" "$(in_repo "$low" "gh pr merge 3")"
assert_eq "low-risk force push denied" "deny" "$(in_repo "$low" "git push --force origin main")"
assert_eq "low-risk no-verify denied" "deny" "$(in_repo "$low" "git commit --no-verify -m x")"
assert_eq "low-risk skip env denied" "deny" "$(in_repo "$low" "CLEAN_CODE_SKIP=1 git push")"
assert_eq "low-risk -C elsewhere asks" "ask" "$(in_repo "$low" "git -C /tmp/x push")"
assert_eq "low-risk cd elsewhere asks" "ask" "$(in_repo "$low" "cd /tmp/x && git push")"
assert_eq "no-risk commit allowed" "allow" "$(in_repo "$none" "git commit -m x")"
assert_eq "no-risk feature push allowed" "allow" "$(in_repo "$none" "git push origin feature-x")"
assert_eq "no-risk bare push on feature allowed" "allow" "$(in_repo "$none" "git push")"
assert_eq "no-risk bare push on main asks" "ask" "$(in_repo "$nonemain" "git push")"
assert_eq "no-risk default push asks" "ask" "$(in_repo "$none" "git push origin main")"
assert_eq "no-risk merge allowed" "allow" "$(in_repo "$none" "gh pr merge 3")"
assert_eq "no-risk force push denied" "deny" "$(in_repo "$none" "git push --force origin main")"
assert_eq "no-risk delete push denied" "deny" "$(in_repo "$none" "git push origin --delete x")"
assert_eq "no-risk no-verify denied" "deny" "$(in_repo "$none" "git commit --no-verify -m x")"
assert_eq "no-risk skip env denied" "deny" "$(in_repo "$none" "CLEAN_CODE_SKIP=1 git push")"
assert_eq "no-risk -C elsewhere asks" "ask" "$(in_repo "$none" "git -C /tmp/x push")"
assert_eq "high-risk commit allowed" "allow" "$(in_repo "$hi" "git commit -m x")"
printf 'risk: high\n' > "$hi/.mr-size"
printf 'risk: high\n' > "$hi_main/.mr-size"
assert_eq "risk high push allowed" "allow" "$(in_repo "$hi" "git push")"
assert_eq "risk high bare push on main asks" "ask" "$(in_repo "$hi_main" "git push")"
assert_eq "risk high default push asks" "ask" "$(in_repo "$hi" "git push origin main")"
assert_eq "risk high forge merge asks" "ask" "$(in_repo "$hi" "gh pr merge 3")"
finish
