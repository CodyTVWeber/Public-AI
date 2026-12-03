#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

usage() {
  cat <<'USAGE'
usage: triage-comments.sh [number | -]
Classify unresolved human review threads as simple (auto-fix) or hard (report to the human).
Reads mr-state.sh <number> (number optional), or mr-state JSON on stdin with `-`.
stdout: {simple: n, hard: n, threads: [{id, author, file, line, body, class, why}]}
hard (any signal wins): no file or line; question mark; design, behavior, API, data, security, scope,
  stack, or disagreement wording; body at the 200-char cut (long ask); another thread on the same
  file:line (competing asks). simple needs a file and line plus a nit, typo, naming, style, lint, dead
  code, doc wording, null check, or test-for-a-named-case word. Neither signal: hard (unsure is hard).
exit: 0 ok, 2 usage, other = mr-state.sh exit
USAGE
}

main() {
  case "${1:-}" in
    -h | --help) usage; exit 0 ;;
    "" | - | [0-9]*) ;;
    *) usage >&2; exit 2 ;;
  esac
  local state
  state=$(source_state "$@") || exit $?
  classify <<<"$state"
}

source_state() {
  if [ "${1:-}" = - ]; then cat; else "$here/mr-state.sh" "$@"; fi
}

classify() {
  jq -c --arg hard "$HARD_RE" --arg simple "$SIMPLE_RE" '
    .threads.human_unresolved as $all
    | def same($t): [$all[] | select(.file == $t.file and .line == $t.line)] | length;
    def why($t):
      if $t.file == null or $t.line == null then "not on a line"
      elif same($t) > 1 then "competing asks on one line"
      elif ($t.body | length) >= 200 then "long ask"
      elif ($t.body | test($hard; "i")) then "question or design, behavior, scope wording"
      elif ($t.body | test($simple; "i")) | not then "no simple signal"
      else null end;
    ($all | map(. + {why: why(.)} | . + {class: (if .why == null then "simple" else "hard" end)})) as $t
    | {simple: ($t | map(select(.class == "simple")) | length),
       hard: ($t | map(select(.class == "hard")) | length),
       threads: $t}'
}

HARD_RE='\?|\bwhy\b|should (we|this|it)|what if|\bhow (do|does|will|would|about)\b|could we|\bconsider\b|\binstead\b|alternativ|design|architect|\bapi\b|contract|breaking|backward|security|vulnerab|\bauth|permission|secret|credential|injection|race condition|concurren|deadlock|migration|schema|refactor|\bscope\b|follow.?up|\b(another|parent|child) (mr|pr)\b|\bstack|disagree|not sure|\bi think\b|\bmaybe\b|\bperhaps\b|behavio|performance|\bcache|discuss'
SIMPLE_RE='\btypos?\b|\bnits?\b|nitpick|spelling|misspell|\brename\b|\bnaming\b|whitespace|indent|\bformat|\blint|\bstyle\b|\bunused\b|dead code|wording|\bdocs?\b|null check|\badd (a )?test|trailing|newline|capitaliz'

main "$@"
