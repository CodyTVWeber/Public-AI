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

jq -n '{iid: 7, state: "opened", sha: "aaa111", has_conflicts: false, diverged_commits_count: 0,
  title: "Widget", description: "Adds the widget", target_branch: "main", labels: [],
  draft: false, detailed_merge_status: "mergeable", reviewers: [],
  head_pipeline: {id: 55, status: "success"}}' >"$stubs/mr.json"
cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 7, "web_url": "u", "source_branch": "feat/widget", "title": "Widget", "target_branch": "main"}]
JSON
echo '{"username": "me"}' >"$stubs/user.json"
echo '{"approved_by": []}' >"$stubs/approvals.json"
echo '[{"id": "aaa111", "author_email": "me-example"}]' >"$stubs/commits.json"
echo '[]' >"$stubs/statuses.json"
echo '[]' >"$stubs/jobs.json"

thread() {
  jq -nc --arg id "$1" --argjson notes "$2" '{id: $id, individual_note: false, notes: $notes}'
}
note() {
  jq -nc --argjson id "$1" --arg who "$2" '{id: $id, system: false, resolvable: true, resolved: false,
    author: {username: $who}, position: {new_path: "src/a.kt", new_line: 3}, body: "text"}'
}
ournote() {
  jq -nc --argjson id "$1" '{id: $id, system: false, resolvable: true, resolved: false,
    author: {username: "me"}, position: {new_path: "src/a.kt", new_line: 3}, body: "🤖 _Posted by Claude (AI) on behalf of @me_\n\nfixed"}'
}
write_threads() { printf '%s\n' "$@" | jq -sc . >"$stubs/discussions.json"; }
tick() { run "$mw" "$@"; check "tick exit" 0 "$rc"; }

write_threads "$(thread d1 "[$(note 1 alice)]")"
tick
jcheck "first tick reports an open human thread" '[.actions, .changes[0].detail[0].id, .changes[0].detail[0].new]' '[["triage_comments"],"d1",true]'

tick
jcheck "same thread is quiet on the next tick" .actions '[]'

write_threads "$(thread d1 "[$(note 1 alice), $(note 2 alice)]")"
tick
jcheck "a newer note by the same author is reported" '[.actions, .changes[0].detail[0].id]' '[["triage_comments"],"d1"]'

write_threads "$(thread d1 "[$(note 1 alice), $(note 2 alice), $(ournote 3)]")"
tick
jcheck "our last note waits, no action" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'

write_threads "$(thread d1 "[$(note 1 alice), $(note 2 alice), $(ournote 3), $(note 4 alice)]")"
tick
jcheck "human reply after ours is reported" '.actions' '["triage_comments"]'

write_threads "$(thread d1 "[$(note 1 alice), $(note 2 alice), $(ournote 3), $(note 4 alice)]")" \
  "$(thread d2 "[$(note 5 bob)]")"
tick
jcheck "thread posted between runs is reported" '[.actions, [.changes[0].detail[] | select(.new) | .id]]' '[["triage_comments"],["d2"]]'

tick --reset
jcheck "reset reports every open thread again" '[.first, .actions, [.changes[0].detail[].id]]' '[true,["triage_comments"],["d1","d2"]]'

write_threads "$(thread d3 "[$(ournote 6)]")"
tick --reset
jcheck "first tick with only our last note has no action" '[.first, .actions]' '[true,[]]'

sysnote() {
  jq -nc --argjson id "$1" --arg who "$2" '{id: $id, system: true, resolvable: false,
    author: {username: $who}, body: "changed this line in version 2 of the diff"}'
}

write_threads "$(thread d6 "[$(note 10 alice), $(sysnote 11 me)]")"
tick --reset
jcheck "system note by us after a human note keeps the thread actionable" '[.actions, .changes[0].detail[0].last_author, .snapshot.threads[0].waiting]' '[["triage_comments"],"alice",false]'

write_threads "$(thread d6 "[$(note 10 alice), $(sysnote 11 me), $(sysnote 12 alice)]")"
tick
jcheck "later system notes are not new" '.actions' '[]'

write_threads "$(thread d7 "[$(ournote 13), $(sysnote 14 alice)]")"
tick --reset
jcheck "system note by a human after our reply is not a human note" '[.actions, .snapshot.threads[0].waiting]' '[[],true]'

write_threads "$(thread d7 "[$(ournote 13), $(sysnote 14 alice), $(sysnote 15 alice)]")"
tick
jcheck "system notes after our reply stay quiet" '.actions' '[]'

write_threads "$(thread d4 "[$(note 7 scanner-bot)]")"
tick --reset
jcheck "first tick skips a bot thread" '[.first, .actions]' '[true,[]]'

write_threads "$(thread d4 "[$(note 7 scanner-bot)]")" "$(thread d5 "[$(note 8 carol)]")"
tick --reset
jcheck "bot ignored, human reported" '[.actions, [.changes[0].detail[].id]]' '[["triage_comments"],["d5"]]'

write_threads "$(thread m1 "[$(note 20 me)]")" "$(thread m2 "[$(note 21 me)]")" "$(thread m3 "[$(note 22 me)]")"
rm -rf "$PIR_WATCH_DIR"
tick
jcheck "first tick reports every open thread by the MR author, same username, no prefix" '[.first, .actions, [.changes[0].detail[].id]]' '[true,["triage_comments"],["m1","m2","m3"]]'
tick
jcheck "unchanged threads are quiet on the next tick" .actions '[]'
tick --reset
jcheck "restart with reset reports all three again" '[.actions, [.changes[0].detail[].id]]' '[["triage_comments"],["m1","m2","m3"]]'
write_threads "$(thread m1 "[$(note 20 me), $(ournote 23)]")" "$(thread m2 "[$(note 21 me)]")" "$(thread m3 "[$(note 22 me)]")"
tick --reset
jcheck "a prefixed reply clears only its own thread" '[.actions, [.changes[0].detail[].id]]' '[["triage_comments"],["m2","m3"]]'
write_threads "$(thread m1 "[$(note 20 me), $(ournote 23), $(note 24 me)]")" "$(thread m2 "[$(note 21 me)]")" "$(thread m3 "[$(note 22 me)]")"
tick
jcheck "a new human note on an answered thread is reported without reset" '[.actions, [.changes[0].detail[].id]]' '[["triage_comments"],["m1"]]'

finish
