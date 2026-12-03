#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
ip="$scripts/integrate-plan.sh"

export HOME="$tmp/home"
export XDG_CONFIG_HOME="$tmp/xdg"
unset PIR_INTEGRATE
mkdir -p "$HOME" "$XDG_CONFIG_HOME/public-ai"
user_file="$XDG_CONFIG_HOME/public-ai/integrate"

make_stub_clis
touch "$stubs/cli.fail"
mk_repo "$tmp" "https://gitlab.example.test/grp/proj"
cd "$tmp/work"
git checkout -q -b feat/one
printf 'f\n' >feature.txt
git add feature.txt
git commit -q -m feature
git fetch -q origin
head_before=$(git rev-parse HEAD)

run "$ip" origin/main
check "behind 0 exit" 0 "$rc"
jcheck "behind 0 plan" . '{"strategy":"merge","behind":0,"ahead":1,"conflicts":false,"needed":false,"command":"git merge origin/main"}'

push_from_other_clone "$tmp" one.txt
push_from_other_clone "$tmp" two.txt
git fetch -q origin
run "$ip" origin/main
jcheck "behind 2 needed" '[.behind, .needed, .command]' '[2,true,"git merge origin/main"]'
jcheck "no warning key" 'has("warning")' false
check "head unchanged" "$head_before" "$(git rev-parse HEAD)"
check "tree unchanged" "" "$(git status --porcelain)"

git push -q origin origin/main:refs/heads/rel
git fetch -q origin
run "$ip" rel
jcheck "bare name resolves target" .command '"git merge origin/rel"'

git checkout -q -b feat/conflict origin/main~2
printf 'mine\n' >one.txt
git add one.txt
git commit -q -m mine
run "$ip" origin/main
jcheck "conflicts reported" '[.conflicts, .needed]' '[true,true]'
git checkout -q feat/one

run "$ip" --strategy rebase origin/main
jcheck "flag rebase command" '[.strategy, .command]' '["rebase","git rebase origin/main"]'

export PIR_INTEGRATE=rebase
run "$ip" origin/main
jcheck "env source" .strategy '"rebase"'
run "$ip" --strategy merge origin/main
jcheck "flag beats env" .strategy '"merge"'
unset PIR_INTEGRATE

mkdir -p .ai
printf 'rebase\n' >.ai/integrate
run "$ip" origin/main
jcheck "repo file source" .strategy '"rebase"'
export PIR_INTEGRATE=merge
run "$ip" origin/main
jcheck "env beats repo file" .strategy '"merge"'
unset PIR_INTEGRATE
rm .ai/integrate

printf '  rebase \n' >"$user_file"
run "$ip" origin/main
jcheck "user file source" .strategy '"rebase"'
printf 'merge\n' >.ai/integrate
run "$ip" origin/main
jcheck "repo file beats user file" .strategy '"merge"'
rm .ai/integrate
: >"$user_file"
run "$ip" origin/main
jcheck "empty user file falls to default" .strategy '"merge"'
rm "$user_file"

run "$ip" --strategy squash origin/main
check "bad flag exit" 2 "$rc"
case "$err" in *"merge, rebase"*) check "bad flag lists allowed" ok ok ;; *) check "bad flag lists allowed" ok "$err" ;; esac
export PIR_INTEGRATE=ff
run "$ip" origin/main
check "bad env exit" 2 "$rc"
unset PIR_INTEGRATE
printf 'squash\n' >.ai/integrate
run "$ip" origin/main
check "bad repo file exit" 2 "$rc"
rm .ai/integrate
printf 'squash\n' >"$user_file"
run "$ip" origin/main
check "bad user file exit" 2 "$rc"
rm "$user_file"

run "$ip" --strategy rebase origin/main
jcheck "rebase unpushed branch no warning" 'has("warning")' false

git push -q -u origin feat/one
run "$ip" --strategy rebase origin/main
jcheck "rebase pushed branch warns" .warning '"rewrites pushed history"'
run "$ip" --strategy merge origin/main
jcheck "merge pushed branch no warning" 'has("warning")' false

run "$ip" no-such-ref
check "unknown target exit" 3 "$rc"
run "$ip"
check "no args exit" 2 "$rc"
run "$ip" --strategy
check "flag without value exit" 2 "$rc"
run "$ip" -h
check "help exit" 0 "$rc"

finish
