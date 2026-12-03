#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
wl="$scripts/watch-loop.sh"

make_stub_clis
mk_repo "$tmp" "https://gitlab.example.test/grp/proj"
cd "$tmp/work"
git checkout -q -b s2
git config user.email me-example
export PIR_WATCH_DIR="$tmp/watch"

write_mr() {
  local n
  for n in 7 10 20; do
    jq -n --arg st "$1" --argjson n "$n" '{iid: $n, state: $st, sha: "aaa111", has_conflicts: false, diverged_commits_count: 0,
      title: "Widget", description: "Adds the widget", target_branch: "main", labels: [],
      draft: false, detailed_merge_status: "mergeable", reviewers: [],
      head_pipeline: {id: 55, status: "success"}}' >"$stubs/mr-$n.json"
  done
}
cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 10, "web_url": "u10", "source_branch": "s1", "title": "One", "target_branch": "main"},
 {"iid": 20, "web_url": "u20", "source_branch": "s2", "title": "Two", "target_branch": "s1"}]
JSON
echo '{"username": "me"}' >"$stubs/user.json"
echo '{"approved_by": []}' >"$stubs/approvals.json"
echo '[{"id": "aaa111", "author_email": "me-example"}]' >"$stubs/commits.json"
echo '[]' >"$stubs/statuses.json"
echo '[]' >"$stubs/jobs.json"
note() {
  jq -nc --argjson id "$1" '{id: $id, system: false, resolvable: true, resolved: false,
    author: {username: "alice"}, position: {new_path: "src/a.kt", new_line: 3}, body: "text"}'
}
thread() { jq -nc --arg id "$1" --argjson n "$2" '{id: $id, individual_note: false, notes: [$n]}'; }
write_threads() { printf '%s\n' "$@" | jq -sc . >"$stubs/discussions.json"; }
events() { printf '%s\n' "$out" | jq -sc "$1"; }

write_mr opened
write_threads "$(thread d1 "$(note 1)")"

run "$wl" --stack-from s2 --once
check "once exit" 0 "$rc"
check "once events" '["change","change","wait","end"]' "$(events '[.[].event]')"
check "once stack numbers" '[10,20]' "$(events '[.[] | select(.event == "change") | .number]')"
check "once change carries the actions" '["triage_comments"]' "$(events '.[0].actions')"
check "once wait is the minimum" '60' "$(events '.[2].next_wait_s')"
check "once end reason" '"once"' "$(events '.[3].reason')"

run "$wl" --stack-from s2 --once
check "second once: no change events" '["wait","end"]' "$(events '[.[].event]')"
check "second once: wait stepped" '90' "$(events '.[0].next_wait_s')"

run "$wl" --stack-from s2 --once --step 10
check "step flag reaches mr-watch" '["wait","end"]' "$(events '[.[].event]')"
check "step flag sets the increment" '100' "$(events '.[0].next_wait_s')"

run "$wl" --stack-from s2 --once --reset
check "once with reset reports open threads again" '["change","change","wait","end"]' "$(events '[.[].event]')"

run "$wl" 7 --once --max-time 1h
check "single number" '[7]' "$(events '[.[] | select(.event == "change") | .number]')"

write_mr merged
run "$wl" --stack-from s2 --min 1 --max-running 1 --max-idle 1
check "all done exit" 0 "$rc"
check "all done events" '["change","change","end"]' "$(events '[.[].event]')"
check "all done: done flagged" '[true,true]' "$(events '[.[] | select(.event == "change") | .done]')"
check "all done reason" '"all_done"' "$(events '.[-1].reason')"

write_mr opened
write_threads "$(thread d1 "$(note 1)")"
log="$tmp/loop.log"
rm -rf "$PIR_WATCH_DIR"
"$wl" --stack-from s2 --min 1 --max-running 1 --max-idle 1 --max-time 7 >"$log" &
loop_pid=$!
sleep 3
write_threads "$(thread d1 "$(note 1)")" "$(thread d2 "$(note 2)")"
loop_rc=0
wait "$loop_pid" || loop_rc=$?
out=$(cat "$log")
check "max-time exit" 0 "$loop_rc"
check "max-time reason" '"max_time"' "$(events '.[-1].reason')"
check "change after the first keeps the loop running" '[10,20,10,20]' "$(events '[.[] | select(.event == "change") | .number]')"
check "the new thread arrived as a later event" '"d2"' "$(events '[.[] | select(.event == "change")][2].changes[0].detail | map(select(.new)) | .[0].id')"

run "$wl" --stack-from s2 --max-time 0
check "bad max-time exit" 2 "$rc"
run "$wl" --max-time 5
check "no target exit" 2 "$rc"
run "$wl" 7 --stack-from s2
check "both targets exit" 2 "$rc"
run "$wl" 7 --min
check "flag without value exit" 2 "$rc"

touch "$stubs/cli.fail"
run "$wl" --stack-from s2 --once
check "forge error exits non-zero" 3 "$rc"
check "forge error event" '["error"]' "$(events '[.[].event]')"
rm "$stubs/cli.fail"

cd "$tmp"
run "$wl" 7 --once
check "outside a repo exits 3" 3 "$rc"
check "outside a repo says why" "not a git repository" "$err"

finish
