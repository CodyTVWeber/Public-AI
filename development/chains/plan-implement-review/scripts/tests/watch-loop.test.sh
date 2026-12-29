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
wait_for_changes() {
  local tries=0 seen
  while [ "$tries" -lt 400 ]; do
    seen=$(grep -c '"event":"change"' "$1" || true)
    [ "$seen" -lt "$2" ] || return 0
    tries=$((tries + 1))
    sleep 0.05
  done
}
events() { printf '%s\n' "$out" | jq -sc "$1"; }

write_mr opened
write_threads "$(thread d1 "$(note 1)")"

run "$wl" --stack-from s2 --once
check "once exit" 0 "$rc"
check "once events" '["change","change","wait","end"]' "$(events '[.[].event]')"
check "once stack numbers" '[10,20]' "$(events '[.[] | select(.event == "change") | .number]')"
check "once change carries the actions" '["triage_comments"]' "$(events '.[0].actions')"
check "once wait is the minimum" '30' "$(events '.[2].next_wait_s')"
check "once end reason" '"once"' "$(events '.[3].reason')"

run "$wl" --stack-from s2 --once
check "second once: no change events" '["wait","end"]' "$(events '[.[].event]')"
check "second once: wait stepped" '60' "$(events '.[0].next_wait_s')"

run "$wl" --stack-from s2 --once --step 10
check "step flag reaches mr-watch" '["wait","end"]' "$(events '[.[].event]')"
check "step flag sets the increment" '70' "$(events '.[0].next_wait_s')"

run "$wl" --stack-from s2 --once --reset
check "once with reset reports open threads again" '["change","change","wait","end"]' "$(events '[.[].event]')"

jq '.draft = true' "$stubs/mr-10.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr-10.json"
run "$wl" --stack-from s2 --once --reset
check "stack: one ready PR keeps the loop tight" '30' "$(events '[.[] | select(.event == "wait")][0].next_wait_s')"
jq '.draft = true' "$stubs/mr-20.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr-20.json"
run "$wl" --stack-from s2 --once --reset --draft-min 120
check "stack: all drafts relax to the draft minimum" '120' "$(events '[.[] | select(.event == "wait")][0].next_wait_s')"
run "$wl" --stack-from s2 --once --draft-step 0
check "zero draft step exit" 2 "$rc"
write_mr opened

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
"$wl" --stack-from s2 --min 1 --max-running 1 --max-idle 1 --max-time 120 >"$log" &
loop_pid=$!
wait_for_changes "$log" 2
write_threads "$(thread d1 "$(note 1)")" "$(thread d2 "$(note 2)")"
wait_for_changes "$log" 4
write_mr merged
loop_rc=0
wait "$loop_pid" || loop_rc=$?
out=$(cat "$log")
check "loop exit" 0 "$loop_rc"
check "loop reason" '"all_done"' "$(events '.[-1].reason')"
check "change after the first keeps the loop running" '[10,20,10,20]' "$(events '[.[] | select(.event == "change")][0:4] | map(.number)')"
check "the new thread arrived as a later event" '"d2"' "$(events '[.[] | select(.event == "change")][2].changes[0].detail | map(select(.new)) | .[0].id')"

set_pipeline() {
  local n
  for n in 7 10 20; do
    jq --arg st "$1" '.head_pipeline.status = $st' "$stubs/mr-$n.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr-$n.json"
  done
}
write_mr opened
write_threads
set_pipeline success
rm -rf "$PIR_WATCH_DIR"
run "$wl" 7 --exit-on pipeline-terminal --min 1 --max-running 1 --max-idle 1
check "terminal on first pass exit" 0 "$rc"
check "terminal on first pass exits on that pass" '"exit"' "$(events '.[-1].event')"
check "exit event body" '{"event":"exit","reason":"pipeline_terminal","number":7,"pipeline":"success"}' "$(events '.[-1]')"

set_pipeline failed
rm -rf "$PIR_WATCH_DIR"
run "$wl" 7 --exit-on pipeline-terminal
check "failed is terminal" '"failed"' "$(events '.[-1].pipeline')"

set_pipeline running
rm -rf "$PIR_WATCH_DIR"
log="$tmp/term.log"
"$wl" 7 --exit-on pipeline-terminal --min 1 --max-running 1 --max-idle 1 --max-time 20 >"$log" &
loop_pid=$!
sleep 2.5
check "running pipeline emits no exit while running" 0 "$(grep -c '"event":"exit"' "$log" || true)"
set_pipeline success
loop_rc=0
wait "$loop_pid" || loop_rc=$?
out=$(cat "$log")
check "running then success exit" 0 "$loop_rc"
check "running then success ends with exit event" '{"event":"exit","reason":"pipeline_terminal","number":7,"pipeline":"success"}' "$(events '.[-1]')"

set_pipeline running
rm -rf "$PIR_WATCH_DIR"
run "$wl" 7 --exit-on pipeline-terminal --min 1 --max-running 1 --max-idle 1 --max-time 2
check "running throughout ends at max-time" '"max_time"' "$(events '.[-1].reason')"
check "running throughout emits no exit event" '0' "$(events '[.[] | select(.event == "exit")] | length')"

set_pipeline success
rm -rf "$PIR_WATCH_DIR"
run "$wl" 7 --once
check "flag absent: once ignores a terminal pipeline" '["wait","end"]' "$(events '[.[].event]')"
run "$wl" 7 --once --exit-on pipeline-terminal --reset
check "flag with once exits on terminal" '["exit"]' "$(events '[.[].event]')"
run "$wl" 7 --exit-on bogus
check "unknown exit-on value exit" 2 "$rc"
run "$wl" 7 --exit-on pipeline-terminal,bogus
check "unknown value in an exit-on list exit" 2 "$rc"
run "$wl" 7 --exit-on
check "exit-on without value exit" 2 "$rc"

watch_comments() {
  run "$wl" 7 --exit-on human-comment --min 1 --max-running 1 --max-idle 1 --max-time 2 "$@"
}
set_pipeline running
write_threads "$(thread d1 "$(note 1)")"
rm -rf "$PIR_WATCH_DIR"
watch_comments --reset
check "open human thread wakes the host" '"human_comment"' "$(events '.[-1].reason')"
check "human comment exit names the thread" '["d1"]' "$(events '.[-1].notes | map(.id)')"
watch_comments
check "restart without reset ignores a seen thread" '"max_time"' "$(events '.[-1].reason')"
write_threads "$(thread d1 "$(note 1)")" "$(thread d2 "$(note 2)")"
watch_comments
check "restart without reset wakes on a new thread" '["d2"]' "$(events '.[-1].notes | map(.id)')"
ours=$(note 3 | jq -c '.body = "🤖 _Posted by Helper (AI)_ done"')
write_threads "$(thread d3 "$ours")"
watch_comments
check "our own note does not wake the host" '"max_time"' "$(events '.[-1].reason')"
set_pipeline success
write_threads "$(thread d4 "$(note 4)")"
run "$wl" 7 --exit-on pipeline-terminal,human-comment --min 1 --max-running 1 --max-idle 1 --max-time 2
check "a human comment is reported before the pipeline end" '"human_comment"' "$(events '.[-1].reason')"
run "$wl" 7 --exit-on pipeline-terminal --exit-on human-comment --min 1 --max-running 1 --max-idle 1 --max-time 2
check "repeated exit-on keeps both events" '"pipeline_terminal"' "$(events '.[-1].reason')"
write_mr opened
write_threads "$(thread d1 "$(note 1)")"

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

export PIR_RETRY_SLEEPS="0 0 0"
write_mr opened
write_threads "$(thread d1 "$(note 1)")"
rm -rf "$PIR_WATCH_DIR"

echo 2 >"$stubs/cli.flaky"
run "$wl" --stack-from s2 --once --reset
check "two transient failures are retried away" 0 "$rc"
check "retried call yields the normal events" '["change","change","wait","end"]' "$(events '[.[].event]')"
check "no warning when retries succeed" 'false' "$(events '.[2] | has("warning")')"
rm -f "$stubs/cli.flaky"

touch "$stubs/cli.down"
run "$wl" 7 --once --reset
check "persistent transient error skips the tick" 0 "$rc"
check "skipped tick is a wait with a warning" '["wait","end"]' "$(events '[.[].event]')"
check "warning names the cause" 'true' "$(events '.[0].warning | test("connection reset by peer")')"
check "streak counted" "1" "$(cat "$PIR_WATCH_DIR/loop-fails")"
run "$wl" 7 --once
check "second consecutive skip still waits" '["wait","end"]' "$(events '[.[].event]')"
run "$wl" 7 --once
check "third consecutive skip ends the loop" 1 "$rc"
check "third skip emits an error event" '["error"]' "$(events '[.[].event]')"
check "error names the streak" 'true' "$(events '.[0].message | test("3 consecutive")')"
rm -f "$stubs/cli.down"

run "$wl" 7 --once
check "a good pass after a failure succeeds" '["change","wait","end"]' "$(events '[.[].event]')"
check "good pass clears the streak" "0" "$(cat "$PIR_WATCH_DIR/loop-fails")"

touch "$stubs/cli.down"
run "$wl" 7 --once --reset
rm -f "$stubs/cli.down"
run "$wl" 7 --once
run "$wl" 7 --once
check "non-consecutive failures do not end the loop" 0 "$rc"
check "clean pass resets after skips" "0" "$(cat "$PIR_WATCH_DIR/loop-fails")"

touch "$stubs/cli.down"
PIR_WATCH_MAX_FAILS=2 run "$wl" 7 --once --reset
check "first skip under a limit of 2 waits" 0 "$rc"
PIR_WATCH_MAX_FAILS=2 run "$wl" 7 --once
check "second skip under a limit of 2 ends" 1 "$rc"
rm -f "$stubs/cli.down"

cat >"$tmp/forge-cli.sh" <<SCRIPT
. "$scripts/lib-forge.sh"
forge_cli glab api merge_requests/7/approvals
SCRIPT
echo 1 >"$stubs/cli.flaky"
: >"$stubs/calls.log"
run bash "$tmp/forge-cli.sh"
check "forge_cli retries once then succeeds" 0 "$rc"
check "forge_cli returns the stdout of the good try" '{"approved_by": []}' "$out"
check "forge_cli made two attempts" 2 "$(grep -c approvals "$stubs/calls.log")"
rm -f "$stubs/cli.flaky"

: >"$stubs/calls.log"
touch "$stubs/cli.fail"
run bash "$tmp/forge-cli.sh"
check "precondition error is not retried" 1 "$rc"
check "precondition error made one attempt" 1 "$(grep -c approvals "$stubs/calls.log")"
rm -f "$stubs/cli.fail"

: >"$stubs/calls.log"
touch "$stubs/cli.down"
run bash "$tmp/forge-cli.sh"
check "forge_cli gives up after 4 attempts" 4 "$(grep -c approvals "$stubs/calls.log")"
check "forge_cli keeps the failing exit code" 1 "$rc"
check "forge_cli passes stderr through" "read: connection reset by peer" "$err"
rm -f "$stubs/cli.down"

cd "$tmp/work"
git checkout -q -b r1 main
echo s1 >r1.txt; git add r1.txt; git commit -q -m s1
s1sha=$(git rev-parse HEAD)
git checkout -q -b r2
echo s2 >r2.txt; git add r2.txt; git commit -q -m s2
git push -q origin r1 r2
cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 20, "web_url": "u20", "source_branch": "r2", "title": "Two", "target_branch": "main"}]
JSON
jq -nc --arg s "$s1sha" '[{iid: 10, sha: $s, target_branch: "main"}]' >"$stubs/mr_merged.json"
write_mr opened
rm -rf "$PIR_WATCH_DIR"
run "$wl" --stack-from r1 --once --reset
check "merged root advances to the child" 0 "$rc"
check "advance event names both MRs" '{"event":"advance","from":10,"to":20}' "$(events '.[0]')"
check "child is then watched" '[20]' "$(events '[.[] | select(.event == "change") | .number]')"
echo '[]' >"$stubs/mr_merged.json"
run "$wl" --stack-from r1 --once --reset
check "root with no merged MR still errors" 3 "$rc"

cd "$tmp"
run "$wl" 7 --once
check "outside a repo exits 3" 3 "$rc"
check "outside a repo says why" "not a git repository" "$err"

finish
