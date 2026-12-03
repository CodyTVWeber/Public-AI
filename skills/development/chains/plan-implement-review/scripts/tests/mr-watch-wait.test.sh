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
  jq -n --arg st "${1:-success}" '{iid: 7, state: "opened", sha: "aaa111", has_conflicts: false, diverged_commits_count: 0,
    title: "Widget", description: "Adds the widget", target_branch: "main", labels: ["feature"],
    draft: false, detailed_merge_status: "mergeable", reviewers: [],
    head_pipeline: {id: 55, status: $st}}' >"$stubs/mr.json"
}
tweak() { jq "$1" "$stubs/mr.json" >"$stubs/t.tmp" && mv "$stubs/t.tmp" "$stubs/mr.json"; }

cat >"$stubs/mr_list.json" <<'JSON'
[{"iid": 7, "web_url": "u", "source_branch": "feat/widget", "title": "Widget", "target_branch": "main"}]
JSON
echo '{"username": "me"}' >"$stubs/user.json"
echo '{"approved_by": []}' >"$stubs/approvals.json"
echo '[{"id": "aaa111", "author_email": "me-example"}]' >"$stubs/commits.json"
echo '[]' >"$stubs/statuses.json"
echo '[]' >"$stubs/jobs.json"
echo '[]' >"$stubs/discussions.json"

fresh() { "$mw" --reset --peek >/dev/null; }

waits() {
  local w=() i
  for i in $(seq 1 "$1"); do
    run "$mw" "${@:2}"
    w+=("$(jq -r .next_wait_s <<<"$out")")
  done
  local IFS=,
  printf '%s' "${w[*]}"
}

base_mr
check "first tick then linear steps" "60,90,120,150,180,210,240" "$(waits 7)"

tweak '.labels = ["feature", "urgent"]'
run "$mw"
jcheck "change resets to the minimum" .next_wait_s 60
run "$mw"
jcheck "quiet after a change steps again" .next_wait_s 90

run "$mw" --peek
jcheck "peek reports the next wait" .next_wait_s 120
run "$mw" --peek
jcheck "peek leaves the stored wait alone" .next_wait_s 120
run "$mw"
jcheck "tick after peek continues" .next_wait_s 120

run "$mw" --reset
jcheck "reset starts over" .next_wait_s 60

base_mr running
fresh
check "running pipeline caps at 300" "60,90,120,150,180,210,240,270,300,300" "$(waits 10)"
tweak '.head_pipeline.status = "pending"'
run "$mw"
jcheck "pending pipeline caps at 300" .next_wait_s 300
base_mr success
run "$mw"
jcheck "pipeline finishing is a change" .next_wait_s 60
check "steps continue once the pipeline is done" "90,120,150,180,210,240" "$(waits 6)"

base_mr
fresh
check "min flag sets the floor and the start" "10,40,70,100" "$(waits 4 --min 10)"
fresh
check "max-idle flag caps the wait" "60,90,120,150,150" "$(waits 5 --max-idle 150)"
base_mr running
fresh
check "max-running flag caps the wait" "60,90,90" "$(waits 3 --max-running 90)"
base_mr
fresh
check "flags after the number" "60,90" "$(waits 2 7 --min 60)"

fresh
check "step flag sets the increment" "60,70,80,90" "$(waits 4 --step 10)"
fresh
check "default idle cap is 1200" "60,660,1200,1200" "$(waits 4 --step 600)"
base_mr running
fresh
check "default running cap is 300" "60,180,300,300" "$(waits 4 --step 120)"

run "$mw" --step 0
check "zero step rejected" 2 "$rc"
run "$mw" --min 0
check "zero seconds rejected" 2 "$rc"
run "$mw" --max-idle abc
check "non-numeric seconds rejected" 2 "$rc"
run "$mw" --min
check "flag without value rejected" 2 "$rc"

finish
