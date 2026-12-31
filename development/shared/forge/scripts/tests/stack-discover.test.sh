#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
sd="$scripts/stack-discover.sh"

make_stub_clis
mk_repo "$tmp" "https://gitlab.example.test/grp/proj"
cd "$tmp/work"
git checkout -q -b s2

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 30, "web_url": "u30", "source_branch": "s3", "title": "Three", "target_branch": "s2"},
 {"iid": 10, "web_url": "u10", "source_branch": "s1", "title": "One", "target_branch": "main"},
 {"iid": 20, "web_url": "u20", "source_branch": "s2", "title": "Two", "target_branch": "s1"},
 {"iid": 99, "web_url": "u99", "source_branch": "other", "title": "Other", "target_branch": "main"}]
JSON

run "$sd"
check "current branch exit" 0 "$rc"
jcheck "stack is bottom-up from the middle" '[.stack[].branch]' '["s1","s2","s3"]'
jcheck "numbers follow the forge" '[.stack[].number]' '[10,20,30]'
jcheck "target is the bottom base" .target '"main"'
jcheck "no forks" .forks '[]'
jcheck "unrelated PR left out" '[.stack[].branch | select(. == "other")]' '[]'

run "$sd" s3
jcheck "from the top branch" '[.stack[].branch]' '["s1","s2","s3"]'
run "$sd" 10
jcheck "from the bottom by number" '[.stack[].branch]' '["s1","s2","s3"]'
run "$sd" 99
jcheck "single PR stack" '[.stack[].branch]' '["other"]'

run "$sd" nope
check "unknown branch exit" 3 "$rc"
run "$sd" 5
check "unknown number exit" 3 "$rc"
run "$sd" --bogus
check "bad flag exit" 2 "$rc"
run "$sd" a b
check "too many args exit" 2 "$rc"

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 10, "web_url": "u10", "source_branch": "s1", "title": "One", "target_branch": "main"},
 {"iid": 20, "web_url": "u20", "source_branch": "s2", "title": "Two", "target_branch": "s1"},
 {"iid": 21, "web_url": "u21", "source_branch": "s2b", "title": "Two b", "target_branch": "s1"}]
JSON
run "$sd" s1
jcheck "fork stops the walk" '[.stack[].branch]' '["s1"]'
jcheck "fork lists children" .forks '["s2","s2b"]'

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 1, "web_url": "a", "source_branch": "x", "title": "X", "target_branch": "y"},
 {"iid": 2, "web_url": "b", "source_branch": "y", "title": "Y", "target_branch": "x"}]
JSON
run "$sd" x
check "cycle terminates" 0 "$rc"

touch "$stubs/cli.fail"
run "$sd" s1
check "cli failure exit" 3 "$rc"
rm "$stubs/cli.fail"
no_mutations "read-only"

rm -f "$stubs/mr_list.json"
make_stub_clis
git remote set-url origin "https://github.example.test/grp/proj"
cat >"$stubs/gh_list.json" <<'JSON'
[{"number": 4, "url": "g4", "headRefName": "g1", "title": "G1", "baseRefName": "main"},
 {"number": 5, "url": "g5", "headRefName": "g2", "title": "G2", "baseRefName": "g1"}]
JSON
PIR_FORGE=github run "$sd" g2
jcheck "github stack" '[.stack[].number]' '[4,5]'
jcheck "github target" .target '"main"'

finish
