#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../test-lib.sh"
new_tmp
cd "$TMPROOT"

guard="$here/../guard/git-approval-guard.sh"

decision() {
  local out rc
  out="$("$guard" --command "$1" 2>/dev/null)"; rc=$?
  case "$rc" in 0|1|3) ;; *) echo "error"; return ;; esac
  [ -z "$out" ] && { echo "none"; return; }
  printf '%s' "${out%%$'\n'*}"
}
reason() { "$guard" --command "$1" 2>/dev/null | tail -n +2; }
expect() { assert_eq "$2 :: $1" "$1" "$(decision "$2")"; }

expect none 'ls -la'
expect none 'git status'
expect none 'git log --oneline | head -5'
expect none 'git diff --staged'
expect none 'echo "git push is next"'

expect allow 'git commit -m "x"'
expect allow 'git push'
expect ask 'git push origin main'
expect ask 'git push origin HEAD:main'
expect allow 'git push origin feature-x'
expect ask 'git -C some/dir push'
expect allow 'git --no-pager commit -am msg'
expect allow 'git -c user.name=x commit -m y'
expect allow 'env X=1 git push'
expect allow 'FOO=bar git commit -m x'
expect allow 'sh -c "git push"'
expect ask 'bash -lc "cd d && git commit -m y"'
expect allow 'git add -A && git commit -m x'
expect allow 'git add . ; git push'
expect allow 'ls | git push'
expect ask 'echo `git push`'
expect ask 'echo $(git commit -m x)'
expect allow 'sudo -u someone git push'
expect allow 'timeout 5 git push'
expect ask 'git push --force origin main'
expect ask 'git commit -m "unterminated'
expect allow '/usr/bin/git commit -m x'
expect allow 'if true; then git push; fi'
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
expect allow 'CLEAN_CODE_SKIP=0 git push'
expect allow 'git commit -m "fix -n handling"'
expect allow 'git push -n'
expect allow 'git commit -am "x --no-verify"'

repo="$TMPROOT/repo"
new_repo "$repo"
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

low="$TMPROOT/lowrisk"; mkdir -p "$low"; git -C "$low" init -q
printf 'risk: low\n' > "$low/.mr-size"
none="$TMPROOT/norisk"; mkdir -p "$none"; git -C "$none" init -q
printf 'risk: none\n' > "$none/.mr-size"
hi="$TMPROOT/highrisk"; mkdir -p "$hi"; git -C "$hi" init -q
in_repo() { local out; out="$("$guard" --cwd "$1" --command "$2")"; printf '%s' "${out%%$'\n'*}" | sed 's/^$/none/'; }
assert_eq "low-risk commit allowed" "allow" "$(in_repo "$low" "git commit -m x")"
assert_eq "low-risk feature push allowed" "allow" "$(in_repo "$low" "git push origin feature-x")"
assert_eq "low-risk default push asks" "ask" "$(in_repo "$low" "git push origin main")"
assert_eq "low-risk merge allowed" "allow" "$(in_repo "$low" "gh pr merge 3")"
assert_eq "low-risk force push denied" "deny" "$(in_repo "$low" "git push --force origin main")"
assert_eq "low-risk no-verify denied" "deny" "$(in_repo "$low" "git commit --no-verify -m x")"
assert_eq "low-risk skip env denied" "deny" "$(in_repo "$low" "CLEAN_CODE_SKIP=1 git push")"
assert_eq "low-risk -C elsewhere asks" "ask" "$(in_repo "$low" "git -C /tmp/x push")"
assert_eq "low-risk cd elsewhere asks" "ask" "$(in_repo "$low" "cd /tmp/x && git push")"
assert_eq "no-risk commit allowed" "allow" "$(in_repo "$none" "git commit -m x")"
assert_eq "no-risk feature push allowed" "allow" "$(in_repo "$none" "git push origin feature-x")"
assert_eq "no-risk default push asks" "ask" "$(in_repo "$none" "git push origin main")"
assert_eq "no-risk merge allowed" "allow" "$(in_repo "$none" "gh pr merge 3")"
assert_eq "no-risk force push denied" "deny" "$(in_repo "$none" "git push --force origin main")"
assert_eq "no-risk delete push denied" "deny" "$(in_repo "$none" "git push origin --delete x")"
assert_eq "no-risk no-verify denied" "deny" "$(in_repo "$none" "git commit --no-verify -m x")"
assert_eq "no-risk skip env denied" "deny" "$(in_repo "$none" "CLEAN_CODE_SKIP=1 git push")"
assert_eq "no-risk -C elsewhere asks" "ask" "$(in_repo "$none" "git -C /tmp/x push")"
assert_eq "high-risk commit allowed" "allow" "$(in_repo "$hi" "git commit -m x")"
printf 'risk: high\n' > "$hi/.mr-size"
assert_eq "risk high push allowed" "allow" "$(in_repo "$hi" "git push")"
assert_eq "risk high default push asks" "ask" "$(in_repo "$hi" "git push origin main")"
assert_eq "risk high forge merge asks" "ask" "$(in_repo "$hi" "gh pr merge 3")"
finish
