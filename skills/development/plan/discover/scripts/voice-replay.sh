#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: voice-replay.sh <session.json> [--max-words N]   (-h|--help)
Replays a discover quick mode B session log and checks turn shape. Ear-feel stays a manual check.
Session: {slots[], turns[{role: ai|human, text, asks[] (ai), fills[] (human)}]}
  (sample: skills/development/plan/discover/assets/sample-session.json)
Stdout JSON: {file, ok, turns, violations[{turn, rule, detail}]}  (turn is 1-based)
Rules
  long-turn   AI turn over N words (default 12)
  multi-ask   AI turn with more than one ask: asks[] over 1, or more than one "?"
  re-ask      AI turn asks a slot a human turn already filled
  bad-slot    ask or fill names a slot not in slots[]
Exit: 0 clean, 1 violations, 2 usage or unreadable JSON
USAGE
}

DEFAULT_MAX_WORDS=12

replay() {
  jq --arg f "$1" --argjson max "$2" '
    def words: [splits("[[:space:]]+") | select(length > 0)] | length;
    def asks_in: (.text | [scan("[?]")] | length);
    . as $s
    | reduce range(0; ($s.turns | length)) as $i ({filled: [], v: []};
        ($s.turns[$i]) as $t
        | ([($t.asks // []), ($t.fills // [])] | add | map(select(. as $n | ($s.slots | index($n)) | not))) as $unknown
        | .v += [$unknown[] | {turn: ($i + 1), rule: "bad-slot", detail: .}]
        | if $t.role == "ai" then
            (if ($t | .text | words) > $max then .v += [{turn: ($i + 1), rule: "long-turn", detail: "\($t | .text | words) words"}] else . end)
            | (if (($t.asks // []) | length) > 1 or ($t | asks_in) > 1 then .v += [{turn: ($i + 1), rule: "multi-ask", detail: $t.text}] else . end)
            | .filled as $done
            | .v += [($t.asks // [])[] | select(. as $n | $done | index($n)) | {turn: ($i + 1), rule: "re-ask", detail: .}]
          else .filled += ($t.fills // []) end)
    | {file: $f, ok: (.v | length == 0), turns: ($s.turns | length), violations: .v}' "$1"
}

file=""
max="$DEFAULT_MAX_WORDS"
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --max-words) max="${2:-}"; shift 2 ;;
    -*) usage >&2; exit 2 ;;
    *) file="$1"; shift ;;
  esac
done
[[ -n "$file" && "$max" =~ ^[0-9]+$ ]] || { usage >&2; exit 2; }
jq -e '(.slots | type == "array") and (.turns | type == "array")' "$file" >/dev/null 2>&1 \
  || { echo "voice-replay: $file is not a session log" >&2; exit 2; }

out="$(replay "$file" "$max")"
printf '%s\n' "$out"
[ "$(jq -r .ok <<<"$out")" = "true" ]
