#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
ip="$scripts/integrate-plan.sh"

export HOME="$tmp/home"
export XDG_CONFIG_HOME="$tmp/xdg"
unset PIR_INTEGRATE PIR_INTEGRATE_DEPTH
mkdir -p "$HOME" "$XDG_CONFIG_HOME/public-ai"
user_file="$XDG_CONFIG_HOME/public-ai/integrate-depth"

commit_on() {
  printf '%s\n' "$1" >"$1.txt"
  git add "$1.txt"
  git commit -q -m "$1"
}

make_stub_clis
touch "$stubs/cli.fail"
mk_repo "$tmp" "https://gitlab.example.test/grp/proj"
cd "$tmp/work"
git checkout -q -b s1 origin/main
commit_on s1
for n in 2 3 4 5; do
  git checkout -q -b "s$n"
  commit_on "s$n"
done
git checkout -q s1
push_from_other_clone "$tmp" upstream.txt
git fetch -q origin
list=s1,s2,s3,s4,s5

run "$ip" --stack "$list" origin/main
check "stack exit" 0 "$rc"
jcheck "default depth is 3" .depth 3
jcheck "default takes the bottom 3" '[.stack[].branch]' '["s1","s2","s3"]'
jcheck "default defers the rest" .deferred '["s4","s5"]'
jcheck "each target is the branch below" '[.stack[].target]' '["origin/main","s1","s2"]'
jcheck "behind per entry" '[.stack[].behind]' '[1,0,0]'
jcheck "needed cascades upward from the bottom" '[.stack[].needed]' '[true,true,true]'
jcheck "commands target the branch below" '[.stack[].command]' '["git merge origin/main","git merge s1","git merge s2"]'
jcheck "top-level plan for HEAD is kept" '[.strategy, .behind, .needed]' '["merge",1,true]'

run "$ip" --stack "$list" --depth 9 origin/main
jcheck "depth above the stack takes all" '[(.stack | length), .deferred, .depth]' '[5,[],9]'
run "$ip" --stack "$list" --depth 1 origin/main
jcheck "depth 1 takes the bottom only" '[(.stack | length), .deferred]' '[1,["s2","s3","s4","s5"]]'
run "$ip" --stack "$list" --depth 5 origin/main
jcheck "depth equal to the stack defers nothing" '[(.stack | length), .deferred]' '[5,[]]'

run "$ip" --branch s1 --branch s2 origin/main
jcheck "repeated --branch builds the stack" '[.stack[].branch]' '["s1","s2"]'
run "$ip" --branch s1 --stack s2,s3 origin/main
jcheck "--branch and --stack mix in order" '[.stack[].branch]' '["s1","s2","s3"]'
run "$ip" --strategy rebase --stack s1,s2 origin/main
jcheck "strategy applies to every entry" '[.stack[].command]' '["git rebase origin/main","git rebase s1"]'

export PIR_INTEGRATE_DEPTH=2
run "$ip" --stack "$list" origin/main
jcheck "env depth" '[.depth, (.stack | length)]' '[2,2]'
mkdir -p .ai
printf '4\n' >.ai/integrate-depth
run "$ip" --stack "$list" origin/main
jcheck "env beats repo file" .depth 2
run "$ip" --stack "$list" --depth 1 origin/main
jcheck "flag beats env" .depth 1
unset PIR_INTEGRATE_DEPTH
run "$ip" --stack "$list" origin/main
jcheck "repo file depth" '[.depth, (.stack | length)]' '[4,4]'
printf '5\n' >"$user_file"
run "$ip" --stack "$list" origin/main
jcheck "repo file beats user file" .depth 4
rm .ai/integrate-depth
printf '  2 \n' >"$user_file"
run "$ip" --stack "$list" origin/main
jcheck "user file depth" .depth 2
: >"$user_file"
run "$ip" --stack "$list" origin/main
jcheck "empty user file falls to default" .depth 3
rm "$user_file"

for bad in 0 abc -1 2.5 ""; do
  run "$ip" --stack "$list" --depth "$bad" origin/main
  check "bad flag '$bad' exit" 2 "$rc"
done
check "bad value message" "1" "$(printf '%s' "$err" | grep -c 'depth must be a positive integer')"
PIR_INTEGRATE_DEPTH=0 run "$ip" --stack "$list" origin/main
check "bad env exit" 2 "$rc"
printf 'many\n' >.ai/integrate-depth
run "$ip" --stack "$list" origin/main
check "bad repo file exit" 2 "$rc"
rm .ai/integrate-depth
printf '0\n' >"$user_file"
run "$ip" --stack "$list" origin/main
check "bad user file exit" 2 "$rc"
rm "$user_file"

PIR_INTEGRATE_DEPTH=bad run "$ip" origin/main
check "bad depth config ignored without a stack" 0 "$rc"
jcheck "no stack keeps the single-branch shape" '[has("stack"), has("deferred"), has("depth")]' '[false,false,false]'
jcheck "no stack plan unchanged" '[.strategy, .behind, .ahead, .conflicts, .needed, .command]' '["merge",1,1,false,true,"git merge origin/main"]'

git checkout -q -b t1 s1
commit_on t1
git checkout -q -b t2
commit_on t2
git checkout -q -b t3
commit_on t3
git checkout -q t1
printf 'more\n' >t1b.txt
git add t1b.txt
git commit -q -m t1b
run "$ip" --stack t1,t2,t3 s1
jcheck "lower current, middle behind, upper predicted" '[.stack[].behind]' '[0,1,0]'
jcheck "needed is false below the first needed entry" '[.stack[].needed]' '[false,true,true]'
git checkout -q s1
run "$ip" --stack s2,s3 s1
jcheck "fully current stack needs nothing" '[.stack[].needed]' '[false,false]'

run "$ip" --stack s1,nope origin/main
check "unknown stack branch exit" 3 "$rc"
run "$ip" --stack "$list"
check "stack without target exit" 2 "$rc"
run "$ip" --stack
check "stack flag without value exit" 2 "$rc"
run "$ip" --depth
check "depth flag without value exit" 2 "$rc"
run "$ip" --stack , origin/main
check "empty stack exit" 0 "$rc"
jcheck "empty stack list is the single-branch plan" 'has("stack")' false

git checkout -q s2
cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 1, "web_url": "u1", "source_branch": "s1", "title": "One", "target_branch": "main"},
 {"iid": 2, "web_url": "u2", "source_branch": "s2", "title": "Two", "target_branch": "s1"},
 {"iid": 3, "web_url": "u3", "source_branch": "s3", "title": "Three", "target_branch": "s2"}]
JSON
rm "$stubs/cli.fail"
run "$ip" origin/main
check "discovered stack exit" 0 "$rc"
jcheck "stack omitted: forge supplies it" '[.stack[].branch]' '["s1","s2","s3"]'
run "$ip" --stack s1 origin/main
jcheck "explicit stack wins over discovery" '[.stack[].branch]' '["s1"]'

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 1, "web_url": "u1", "source_branch": "s1", "title": "One", "target_branch": "main"},
 {"iid": 2, "web_url": "u2", "source_branch": "s2", "title": "Two", "target_branch": "s1"},
 {"iid": 4, "web_url": "u4", "source_branch": "s4", "title": "Four", "target_branch": "s1"}]
JSON
git checkout -q s1
run "$ip" origin/main
jcheck "forked stack falls back to the plain plan" 'has("stack")' false

touch "$stubs/cli.fail"
run "$ip" origin/main
jcheck "no forge falls back to the plain plan" 'has("stack")' false

finish
