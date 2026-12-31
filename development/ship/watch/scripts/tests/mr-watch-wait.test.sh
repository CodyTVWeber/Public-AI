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

case_n=0
pwaits() {
  local label=$1 want=$2 dir
  shift 2
  case_n=$((case_n + 1))
  dir="$tmp/case$case_n"
  cp -R "$stubs" "$dir"
  (
    export STUBS="$dir" PIR_WATCH_DIR="$dir/watch"
    waits "$@" >"$dir/result"
  ) 2>/dev/null &
  pending+=("$case_n|$label|$want")
}

collect() {
  local entry id rest label want
  wait
  for entry in ${pending[@]+"${pending[@]}"}; do
    id=${entry%%|*}
    rest=${entry#*|}
    label=${rest%%|*}
    want=${rest#*|}
    check "$label" "$want" "$(<"$tmp/case$id/result")"
  done
}
pending=()

base_mr
check "ready: first tick then linear steps" "30,60,90,120,150,180,210" "$(waits 7)"

tweak '.labels = ["feature", "urgent"]'
run "$mw"
jcheck "change resets to the minimum" .next_wait_s 30
run "$mw"
jcheck "quiet after a change steps again" .next_wait_s 60

run "$mw" --peek
jcheck "peek reports the next wait" .next_wait_s 90
run "$mw" --peek
jcheck "peek leaves the stored wait alone" .next_wait_s 90
run "$mw"
jcheck "tick after peek continues" .next_wait_s 90

run "$mw" --reset
jcheck "reset starts over" .next_wait_s 30

base_mr running
fresh
check "ready: running pipeline caps at 120" "30,60,90,120,120,120" "$(waits 6)"
tweak '.head_pipeline.status = "pending"'
run "$mw"
jcheck "ready: pending pipeline caps at 120" .next_wait_s 120
base_mr success
run "$mw"
jcheck "pipeline finishing is a change" .next_wait_s 30
check "steps continue once the pipeline is done" "60,90,120,150,180,210" "$(waits 6)"

base_mr
pwaits "min flag sets the floor and the start" "10,40,70,100" 4 --min 10
pwaits "max-idle flag caps the wait" "30,60,90,100,100" 5 --max-idle 100
base_mr running
pwaits "max-running flag caps the wait" "30,60,90,90" 4 --max-running 90
base_mr
pwaits "flags after the number" "60,90" 2 7 --min 60

pwaits "step flag sets the increment" "30,40,50,60" 4 --step 10
pwaits "ready: default idle cap is 300" "30,230,300,300" 4 --step 200
base_mr running
pwaits "ready: default running cap is 120" "30,90,120,120" 4 --step 60

base_mr
tweak '.draft = true'
pwaits "draft: first tick then 5 min steps" "300,600,900,1200,1500" 5
pwaits "draft: default idle cap is 3600" "300,2300,3600,3600" 4 --draft-step 2000
tweak '.head_pipeline.status = "running"'
pwaits "draft: running pipeline caps at 900" "300,600,900,900" 4
pwaits "draft: ready flags leave the draft cadence alone" "300,600" 2 --min 10 --step 10 --max-running 20
pwaits "draft-max-running flag caps a running draft" "300,400,400" 3 --draft-max-running 400
base_mr
tweak '.draft = true'
pwaits "draft-min flag sets the draft floor and start" "100,400,700" 3 --draft-min 100
pwaits "draft-max-idle flag caps an idle draft" "300,500,500" 3 --draft-max-idle 500
pwaits "draft-step flag sets the draft increment" "300,360,420" 3 --draft-step 60

fresh
waits 2 >/dev/null
tweak '.draft = false'
run "$mw"
jcheck "draft marked ready is a change: tight at once" .next_wait_s 30
run "$mw"
jcheck "ready after draft steps by 30" .next_wait_s 60
tweak '.draft = true'
run "$mw"
jcheck "ready turned draft starts at the draft minimum" .next_wait_s 300

run "$mw" --draft-min 0
check "zero draft seconds rejected" 2 "$rc"
run "$mw" --draft-step
check "draft flag without value rejected" 2 "$rc"
base_mr

run "$mw" --step 0
check "zero step rejected" 2 "$rc"
run "$mw" --min 0
check "zero seconds rejected" 2 "$rc"
run "$mw" --max-idle abc
check "non-numeric seconds rejected" 2 "$rc"
run "$mw" --min
check "flag without value rejected" 2 "$rc"

collect
finish
