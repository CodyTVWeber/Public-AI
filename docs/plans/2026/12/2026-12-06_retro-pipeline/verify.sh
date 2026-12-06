#!/usr/bin/env bash
set -euo pipefail
root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/out"
mkdir -p "$out"
log="$out/verify.txt"
: >"$log"
fail=0
learn="$root/repo/learn/scripts"

ac_harvest() {
  local kinds
  { user_line "I disagree with that split."; user_line "Do it again."; } \
    | node "$learn/harvest.mjs" >"$out/harvest.txt"
  kinds="$(jq -r '.kind' "$out/harvest.txt")"
  grep -qx disagreement <<<"$kinds"
  grep -qx rework <<<"$kinds"
}

ac_problems() {
  node --input-type=module >"$out/problems.txt" <<EOF
import { fromHit, problems } from 'file://${learn}/lib/opportunity.mjs';
const hit = { turn: 1, role: "user", kind: "correction", excerpt: "No, use the other branch." };
const env = { source: "chat-transcript", source_id: "s", occurred_at: "", raw_ref: "/tmp/s.jsonl" };
const row = fromHit(hit, env);
if (problems(row).length) process.exit(1);
if (!problems({ kind: "nope" }).length) process.exit(1);
console.log("ok");
EOF
}

ac_aggregate_three() {
  rows_jsonl a b c | node "$learn/aggregate.mjs" --min 3 >"$out/aggregate-three.txt"
  jq -e '.clusters[] | select(.count==3) | .proposal.target=="public-ai-files"' "$out/aggregate-three.txt" >/dev/null
}

ac_aggregate_two() {
  rows_jsonl a b | node "$learn/aggregate.mjs" --min 3 >"$out/aggregate-two.txt"
  jq -e '.clusters[] | select(.count==2) | .proposal==null' "$out/aggregate-two.txt" >/dev/null
}

ac_lookback() {
  node "$learn/lookback.mjs" --fixtures >"$out/lookback.txt"
  jq -e '.opportunities|length>=1' "$out/lookback.txt" >/dev/null
  jq -e '.access[] | select(.source=="grok-bot") | .confirmed==false' "$out/lookback.txt" >/dev/null
}

ac_unknown() {
  local rc=0
  node "$learn/lookback.mjs" --source missing >"$out/unknown-source.txt" 2>&1 || rc=$?
  [ "$rc" -eq 2 ]
}

run_one() {
  local name="$1"
  if "$2" >"$out/$name-run.txt" 2>&1; then
    echo "PASS $name" | tee -a "$log"
  else
    echo "FAIL $name" | tee -a "$log"
    fail=1
  fi
}

user_line() {
  node -e 'console.log(JSON.stringify({type:"user",message:{role:"user",content:[{type:"text",text:process.argv[1]}]}}))' "$1"
}

rows_jsonl() {
  local ids_json
  ids_json="$(printf '%s\n' "$@" | jq -R . | jq -s .)"
  node --input-type=module <<EOF
import { fromHit } from 'file://${learn}/lib/opportunity.mjs';
const ids = ${ids_json};
const hit = { turn: 1, role: "user", kind: "correction", excerpt: "No, use the other branch." };
for (const id of ids) {
  const row = fromHit(hit, { source: "chat-transcript", source_id: id, occurred_at: "", raw_ref: "/tmp/"+id });
  console.log(JSON.stringify(row));
}
EOF
}

run_one harvest ac_harvest
run_one problems ac_problems
run_one aggregate-three ac_aggregate_three
run_one aggregate-two ac_aggregate_two
run_one lookback ac_lookback
run_one unknown-source ac_unknown
exit "$fail"
