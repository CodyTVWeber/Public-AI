#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
mw="$scripts/mr-watch.sh"

make_stub_clis
mk_repo "$tmp" "https://gitlab.example.test/grp/proj"
cd "$tmp/work"
git checkout -q -b feat/widget
git config user.email me-example
export PIR_WATCH_DIR="$tmp/watch"

base_mr() {
  jq -n '{iid: 7, state: "opened", sha: "aaa111", has_conflicts: false, diverged_commits_count: 0,
    title: "WID-1 Widget", description: "Adds the widget", target_branch: "main", labels: ["feature"],
    draft: false, detailed_merge_status: "mergeable", reviewers: [{username: "rita"}],
    head_pipeline: {id: 55, status: "success"}}' >"$stubs/mr.json"
}
tweak() { jq "$1" "$stubs/mr.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr.json"; }
tweakf() { jq "$2" "$stubs/$1" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/$1"; }

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 7, "web_url": "u", "source_branch": "feat/widget", "title": "Widget", "target_branch": "main"}]
JSON
echo '{"username": "me"}' >"$stubs/user.json"
echo '{"approved_by": []}' >"$stubs/approvals.json"
echo '[{"id": "aaa111", "author_email": "me-example"}]' >"$stubs/commits.json"
echo '[{"name": "build", "status": "success"}]' >"$stubs/statuses.json"
echo '[]' >"$stubs/jobs.json"
cat >"$stubs/discussions.json" <<'JSON'
[
  {"id": "d1", "notes": [
    {"id": 1, "system": false, "resolvable": true, "resolved": false, "author": {"username": "alice"},
     "position": {"new_path": "src/a.kt", "new_line": 12}, "body": "please rename this"}]}
]
JSON
base_mr

kinds() { printf '%s' "$out" | jq -c '[.changes[].kind]'; }
tick() { run "$mw" "$@"; check "tick exit" 0 "$rc"; }

tick
jcheck "first tick flagged" .first true
jcheck "first tick sees the unseen thread" .actions '["triage_comments"]'
jcheck "first tick thread detail" '.changes[0].detail[0] | [.id, .author, .new]' '["d1","alice",true]'
jcheck "snapshot has ticket key" .snapshot.ticket_keys '["WID-1"]'
jcheck "snapshot head sha" .snapshot.head_sha '"aaa111"'

tick
jcheck "quiet tick has no actions" .actions '[]'
jcheck "quiet tick has no changes" .changes '[]'
jcheck "second tick not first" .first false

tweakf discussions.json '.[0].notes += [{"id": 8, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI) on behalf of @me_\n\nfixed"}]'
tick
jcheck "last note with our prefix is waiting, not actionable" .actions '[]'
jcheck "waiting thread kept in snapshot" '.snapshot.threads[0].waiting' true

tweakf discussions.json '.[0].notes += [{"id": 10, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "human here, same username: please also add a test"}]'
tick
jcheck "same-username note without prefix is a human action" '[.actions, .snapshot.threads[0].waiting]' '[["triage_comments"],false]'
jcheck "same-username reply is not a new thread" '.changes[0].detail[0].new' false
tweakf discussions.json '.[0].notes += [{"id": 11, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI) on behalf of @me_\n\nfixed"}]'
tick
jcheck "prefixed reply after the human note waits again" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'
tweakf discussions.json '.[0].notes += [{"id": 13, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI) on behalf of @james-truitt1_\n\nteammate AI"}]'
tick
jcheck "another user's AI note is a human action" '[.actions, .snapshot.threads[0].waiting]' '[["triage_comments"],false]'
tweakf discussions.json '.[0].notes += [{"id": 14, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI)_\n\nno clause"}]'
tick
jcheck "prefix without on-behalf clause stays ours" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'
tweakf discussions.json '.[0].notes += [{"id": 15, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI) on behalf of @ME_\n\ncase"}]'
tick
jcheck "handle match ignores case" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'
tweakf discussions.json '. + [{"id": "dh", "notes": [{"id": 12, "system": false, "resolvable": true, "resolved": false, "author": {"username": "me"}, "position": {"new_path": "h.kt", "new_line": 1}, "body": "new thread by the MR author, no prefix"}]}]'
tick
jcheck "new thread by the MR author triages without reset" '[.actions, (.changes[0].detail | map(.id))]' '[["triage_comments"],["dh"]]'
tweakf discussions.json 'map(select(.id != "dh"))'
tick

tweakf discussions.json '.[0].notes += [{"id": 9, "system": false, "resolvable": true, "resolved": false, "author": {"username": "alice"}, "body": "still wrong"}]'
tick
jcheck "reply after ours is actionable" .actions '["triage_comments"]'
jcheck "reply is not new thread" '.changes[0].detail[0].new' false

tweakf discussions.json '. + [{"id": "d2", "notes": [{"id": 20, "system": false, "resolvable": true, "resolved": false, "author": {"username": "bob"}, "position": {"new_path": "b.kt", "new_line": 2}, "body": "extract this"}]}]'
tick
jcheck "new thread actionable" '.changes[0].detail | map(.id)' '["d2"]'

tweakf discussions.json '. + [{"id": "d3", "individual_note": true, "notes": [{"id": 30, "system": false, "resolvable": false, "author": {"username": "carol"}, "body": "also update the docs"}]}]'
tick
jcheck "new general note" '[.changes[] | select(.kind == "general_notes") | .detail[0].author]' '["carol"]'
jcheck "general note triages" .actions '["triage_comments"]'
tweakf discussions.json '. + [{"id": "d4", "individual_note": true, "notes": [{"id": 40, "system": true, "resolvable": false, "author": {"username": "carol"}, "body": "added 1 commit"}, {"id": 41}]}]'
tweakf discussions.json '. + [{"id": "d5", "individual_note": true, "notes": [{"id": 50, "system": false, "resolvable": false, "author": {"username": "me"}, "body": "🤖 _Posted by Claude (AI) on behalf of @me_\n\nmy note"}]}]'
tick
jcheck "system and prefixed notes ignored" .actions '[]'
tweakf discussions.json '. + [{"id": "d6", "individual_note": true, "notes": [{"id": 60, "system": false, "resolvable": false, "author": {"username": "me"}, "body": "human note, same username, no prefix"}]}]'
tick
jcheck "same-username general note without prefix triages" '[.actions, (.changes[] | select(.kind == "general_notes") | .detail[0].author)]' '[["triage_comments"],"me"]'

tweak '.description = "Adds the widget, now with gadgets"'
tick
jcheck "description edit replans" .actions '["replan"]'
jcheck "description kind" "$(printf '[.changes[].kind]')" '["description"]'

tweak '.title = "WID-2 Widget"'
tick
jcheck "title and ticket change replan" '[.changes[].kind]' '["title","ticket_keys"]'
jcheck "replan action" .actions '["replan"]'

tweak '.target_branch = "release"'
tick
jcheck "target change replans" '[.changes[].kind]' '["target"]'
jcheck "target action" .actions '["replan"]'

tweak '.labels = ["feature","blocked"]'
tick
jcheck "labels report only" '[.actions, [.changes[].kind]]' '[["report_only"],["labels"]]'
tweak '.draft = true'
tick
jcheck "draft report only" '[.actions, [.changes[].kind]]' '[["report_only"],["draft"]]'
tweak '.reviewers = [{"username":"rita"},{"username":"sam"}]'
tick
jcheck "reviewer added" '[.actions, [.changes[].kind]]' '[["report_only"],["reviewers"]]'
echo '{"approved_by": [{"user": {"username": "rita"}}]}' >"$stubs/approvals.json"
tick
jcheck "approval added" '.changes[0].detail' '{"added":["rita"],"revoked":[]}'
echo '{"approved_by": []}' >"$stubs/approvals.json"
tick
jcheck "approval revoked" '.changes[0].detail' '{"added":[],"revoked":["rita"]}'

tweak '.sha = "bbb222"'
tweakf commits.json '. + [{"id": "bbb222", "author_email": "me-example"}]'
tick
jcheck "own push is silent" '[.actions, [.changes[].kind]]' '[[],[]]'
tweak '.sha = "ccc333"'
tweakf commits.json '. + [{"id": "ccc333", "author_email": "teammate-example"}]'
tick
jcheck "foreign push integrates" '[.actions, .changes[0].kind, .changes[0].detail]' '[["integrate"],"head_moved_by_other",["ccc333"]]'

tweak '.diverged_commits_count = 2'
tick
jcheck "behind target integrates" '[.actions, .changes[0].kind]' '[["integrate"],"needs_integrate"]'
tick
jcheck "same lag is not new" .actions '[]'
tweak '.diverged_commits_count = 0 | .has_conflicts = true'
tick
jcheck "conflicts integrate" .actions '["integrate"]'
tweak '.has_conflicts = false | .detailed_merge_status = "need_rebase"'
tick
jcheck "need_rebase status quiet when conflicts only cleared" .actions '[]'
tweak '.detailed_merge_status = "mergeable"'
tick

tweak '.head_pipeline.status = "failed"'
echo '[{"id": 101, "name": "lint", "status": "failed", "allow_failure": false}]' >"$stubs/jobs.json"
tick
jcheck "failed pipeline fixes ci" '[.actions, .changes[0].detail]' '[["fix_ci"],["lint"]]'
tick
jcheck "same failure is not new" .actions '[]'
echo '[{"id": 101, "name": "lint", "status": "failed", "allow_failure": false}, {"id": 102, "name": "unit", "status": "failed", "allow_failure": false}]' >"$stubs/jobs.json"
tick
jcheck "another failed job fixes ci" '.changes[0].detail' '["lint","unit"]'
tweak '.head_pipeline.status = "success"'
echo '[]' >"$stubs/jobs.json"
tick
jcheck "green is reported" '[.actions, .changes[0].kind]' '[["report_only"],"pipeline"]'

echo '[{"name": "SonarQube Quality Gate", "status": "failed"}]' >"$stubs/statuses.json"
tick
jcheck "failed quality gate fixes ci" '[.actions, .changes[0].kind, .changes[0].detail]' '[["fix_ci"],"quality_gate_failed",["SonarQube Quality Gate"]]'
echo '[{"name": "SonarQube Quality Gate", "status": "success"}]' >"$stubs/statuses.json"
tick
jcheck "gate back to green is silent" .actions '[]'

before=$(cat "$PIR_WATCH_DIR"/*-7.json)
tweak '.title = "WID-2 Peeked"'
tick --peek
jcheck "peek reports the change" '[.changes[].kind]' '["title"]'
check "peek leaves the store" "$before" "$(cat "$PIR_WATCH_DIR"/*-7.json)"
tick --peek
jcheck "peek again sees it again" '[.changes[].kind]' '["title"]'
tick --reset
jcheck "reset starts over" .first true
jcheck "reset baselines metadata, resurfaces threads" '[.changes[].kind]' '["threads","general_notes"]'

tweak '.state = "merged"'
tick
jcheck "merged is done" '[.done, .actions]' '[true,["report_only"]]'
tweak '.state = "closed"'
tick
jcheck "closed is done" .done true

no_mutations "gitlab read-only"

disc_state() {
  jq -n --argjson resolved "$1" --arg last "$2" '[{id: "d1", notes: ([
    {id: 1, system: false, resolvable: true, resolved: $resolved, author: {username: "alice"},
     position: {new_path: "src/a.kt", new_line: 12}, body: "please rename this"}]
    + (if $last == "me" then [{id: 2, system: false, resolvable: true, resolved: $resolved, author: {username: "me"}, body: "🤖 _Posted by Claude (AI) on behalf of @me_\n\nfixed"}] else [] end))}]' >"$stubs/discussions.json"
}
calls() { grep -c -e "$1" "$stubs/calls.log" || true; }

base_mr
: >"$stubs/calls.log"
disc_state false alice
tick --reset
jcheck "resolve flow starts with the open thread" .actions '["triage_comments"]'
run "$mw" resolve 7 d1 aaa111
check "resolve exit" 0 "$rc"
check "resolve sends PUT resolved=true" 1 "$(calls 'api --method PUT projects/:id/merge_requests/7/discussions/d1 -f resolved=true')"
check "resolve records the sha" '{"d1":"aaa111"}' "$(cat "$PIR_WATCH_DIR"/*-7.resolved.json)"
disc_state true me
tick
jcheck "resolved thread is reported" '[.actions, [.changes[].kind]]' '[["report_only"],["thread_resolved"]]'
disc_state false me
tick
jcheck "reopened thread triages even when ours is last" '[.actions, [.changes[].kind], .changes[0].detail[0].id]' '[["triage_comments"],["thread_reopened"],"d1"]'
tick
jcheck "reopened thread is not re-reported" .actions '[]'
disc_state true me
tick
tweak '.head_pipeline.status = "failed"'
echo '[{"id": 101, "name": "lint", "status": "failed", "allow_failure": false}]' >"$stubs/jobs.json"
tick
jcheck "failed pipeline on the resolved sha asks for a reopen" '[.changes[] | select(.kind == "resolved_fix_failed") | .detail]' '[[{"id":"d1","sha":"aaa111"}]]'
run "$mw" reopen 7 d1
check "reopen exit" 0 "$rc"
check "reopen sends resolved=false" 1 "$(calls 'discussions/d1 -f resolved=false')"
check "reopen clears the record" '{}' "$(cat "$PIR_WATCH_DIR"/*-7.resolved.json)"
run "$mw" resolve 7 d1
check "resolve needs a sha" 2 "$rc"
run "$mw" reopen abc d1
check "reopen needs a number" 2 "$rc"

head -c 1200000 /dev/zero | tr '\0' 'x' >"$tmp/big.txt"
big=$(<"$tmp/big.txt")
rm -rf "$PIR_WATCH_DIR"
jq --rawfile d "$tmp/big.txt" '.description = "WID-9 " + $d' "$stubs/mr.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr.json"
tick
jcheck "huge gitlab description ticks" '[.first, .snapshot.title, .snapshot.ticket_keys]' '[true,"WID-1 Widget",["WID-1","WID-9"]]'
check "huge gitlab description hash" "$(printf '%s' "WID-9 $big" | cksum | cut -d' ' -f1)" "$(printf '%s' "$out" | jq -r .snapshot.desc_hash)"
tick
jcheck "huge gitlab description quiet tick" .changes '[]'
base_mr
rm -rf "$PIR_WATCH_DIR"

touch "$stubs/cli.fail"
run "$mw"
check "cli failure exit" 3 "$rc"
rm "$stubs/cli.fail"
run "$mw" --nope
check "bad flag exit" 2 "$rc"
run "$mw" abc
check "bad number exit" 2 "$rc"
run "$mw" --help
check "help exit" 0 "$rc"

: >"$stubs/calls.log"
rm -rf "$PIR_WATCH_DIR"
git remote set-url origin "ssh://github.example.test/grp/proj"
echo '[{"number": 12, "url": "u", "headRefName": "feat/widget", "title": "Widget", "baseRefName": "main"}]' >"$stubs/gh_list.json"
echo '{"login": "me"}' >"$stubs/user.json"
echo 0 >"$stubs/compare.txt"
cat >"$stubs/gh_view.json" <<'JSON'
{"number": 12, "state": "OPEN", "headRefOid": "g1", "baseRefName": "main", "mergeable": "MERGEABLE",
 "mergeStateStatus": "CLEAN", "title": "WID-5 Gadget", "body": "Adds the gadget", "isDraft": false,
 "labels": [{"name": "feature"}], "reviewRequests": [{"login": "rita"}], "latestReviews": [],
 "commits": [{"oid": "g1", "authors": [{"email": "me-example", "login": "me"}]}],
 "comments": [],
 "statusCheckRollup": [{"__typename": "CheckRun", "name": "unit", "status": "COMPLETED", "conclusion": "SUCCESS", "detailsUrl": ""}]}
JSON
cat >"$stubs/gh_graphql.json" <<'JSON'
{"data": {"repository": {"pullRequest": {"reviewThreads": {"nodes": [
  {"id": "t1", "isResolved": false, "path": "web/app.ts", "line": 8,
   "comments": {"nodes": [{"body": "why?", "author": {"login": "dana", "__typename": "User"}}]},
   "lastc": {"nodes": [{"id": "n1", "body": "why?", "author": {"login": "dana"}}]}}
]}}}}}
JSON
gtweak() { jq "$1" "$stubs/gh_view.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/gh_view.json"; }

tick
jcheck "github first tick" '[.first, .actions]' '[true,["triage_comments"]]'
tick
jcheck "github quiet tick" .actions '[]'
gthread() { jq "$1" "$stubs/gh_graphql.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/gh_graphql.json"; }
gthread '.data.repository.pullRequest.reviewThreads.nodes[0].lastc.nodes[0] = {"id": "n2", "body": "human, same username", "author": {"login": "me"}}'
tick
jcheck "github same-username note without prefix is an action" '[.actions, .snapshot.threads[0].waiting]' '[["triage_comments"],false]'
gthread '.data.repository.pullRequest.reviewThreads.nodes[0].lastc.nodes[0] = {"id": "n3", "body": "🤖 _Posted by Claude (AI) on behalf of @me_\n\ndone", "author": {"login": "me"}}'
tick
jcheck "github prefixed note waits" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'
gtweak '.comments = [{"id": "c1", "author": {"login": "erin"}, "body": "heads up"}, {"id": "c2", "author": {"login": "app[bot]"}, "body": "report"}]'
tick
jcheck "github general note, bot skipped" '[.changes[] | select(.kind == "general_notes") | .detail | map(.author)]' '[["erin"]]'
gtweak '.body = "Adds the gadget and more"'
tick
jcheck "github description replans" .actions '["replan"]'
gtweak '.latestReviews = [{"author": {"login": "rita"}, "state": "APPROVED"}]'
tick
jcheck "github approval" '.changes[0].detail' '{"added":["rita"],"revoked":[]}'
gtweak '.headRefOid = "g2" | .commits += [{"oid": "g2", "authors": [{"email": "other-example", "login": "x"}]}]'
tick
jcheck "github foreign push" '[.actions, .changes[0].detail]' '[["integrate"],["g2"]]'
gtweak '.mergeStateStatus = "BEHIND"'
tick
jcheck "github behind integrates" '.actions' '["integrate"]'
gtweak '.mergeStateStatus = "CLEAN" | .statusCheckRollup += [{"__typename": "StatusContext", "context": "SonarQube Code Analysis", "state": "FAILURE"}]'
tick
jcheck "github failing status check" '[.actions[0], (.changes | map(.kind) | index("quality_gate_failed") != null)]' '["fix_ci",true]'
gtweak '.state = "MERGED"'
tick
jcheck "github merged is done" .done true
no_mutations "github read-only"

: >"$stubs/calls.log"
run "$mw" resolve 12 t1 g2
check "github resolve exit" 0 "$rc"
check "github resolve mutation" 1 "$(calls 'resolveReviewThread')"
run "$mw" reopen 12 t1
check "github reopen mutation" 1 "$(calls 'unresolveReviewThread')"
gtweak '.state = "OPEN"'
tick
set_resolved() { jq --argjson r "$1" '.data.repository.pullRequest.reviewThreads.nodes[0] += {isResolved: $r, firstc: {nodes: [{author: {login: "dana"}}]}}' "$stubs/gh_graphql.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/gh_graphql.json"; }
set_resolved true
tick
jcheck "github resolved thread reported" '[.actions, [.changes[].kind]]' '[["report_only"],["thread_resolved"]]'
set_resolved false
tick
jcheck "github reopened thread triages" '[.actions, [.changes[].kind]]' '[["triage_comments"],["thread_reopened"]]'

rm -rf "$PIR_WATCH_DIR"
jq --rawfile d "$tmp/big.txt" '.body = "WID-9 " + $d' "$stubs/gh_view.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/gh_view.json"
tick
jcheck "huge github body ticks" '[.first, .snapshot.title, .snapshot.ticket_keys]' '[true,"WID-5 Gadget",["WID-5","WID-9"]]'
check "huge github body hash" "$(printf '%s' "WID-9 $big" | cksum | cut -d' ' -f1)" "$(printf '%s' "$out" | jq -r .snapshot.desc_hash)"

finish
