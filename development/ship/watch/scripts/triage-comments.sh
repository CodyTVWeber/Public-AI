#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

usage() {
  cat <<'USAGE'
usage: triage-comments.sh [number | -]
Classify unresolved human review threads as simple (auto-fix) or hard (report to the human).
Reads mr-state.sh <number> (number optional), or mr-state JSON on stdin with `-`.
stdout: {simple: n, hard: n, threads: [{id, author, file, line, body, class, why, followup}]}
hard (any signal wins): no file or line; a generated file (fix the source, or no change); design, behavior, API, data, security, scope, stack, or
  disagreement or convention-wide wording (implies, keywords); another thread on the same file:line (competing asks); a question (? or why)
  or a body at the 200-char cut (long ask) with no stated fix. A stated fix is a directive word:
  "X says", should move/be, move this, rename, extract, helper, private. simple needs a file and line
  plus a nit, typo, naming, style, lint, dead code, doc wording, null check, test-for-a-named-case,
  or placement word (helper, private, extension, extract, move, clean code). Neither: hard.
followup: true when the ask also names Public AI, cites clean code, or states a rule to codify; it never blocks simple.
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
  jq -c --arg hard "$HARD_RE" --arg simple "$SIMPLE_RE" --arg question "$QUESTION_RE" \
    --arg fix "$FIX_RE" --arg followup "$FOLLOWUP_RE" --arg generated "$GENERATED_RE" '
    .threads.human_unresolved as $all
    | def same($t): [$all[] | select(.file == $t.file and .line == $t.line)] | length;
    def fixed($t): $t.body | test($fix; "i");
    def why($t):
      if $t.file == null or $t.line == null then "not on a line"
      elif ($t.file | test($generated; "i")) then "generated file: fix at the source or no change"
      elif same($t) > 1 then "competing asks on one line"
      elif ($t.body | length) >= 200 and (fixed($t) | not) then "long ask"
      elif ($t.body | test($hard; "i")) then "question or design, behavior, scope wording"
      elif ($t.body | test($question; "i")) and (fixed($t) | not) then "question or design, behavior, scope wording"
      elif ($t.body | test($simple; "i")) | not then "no simple signal"
      else null end;
    ($all | map(. + {why: why(.), followup: (.body | test($followup; "i"))} | . + {class: (if .why == null then "simple" else "hard" end)})) as $t
    | {simple: ($t | map(select(.class == "simple")) | length),
       hard: ($t | map(select(.class == "hard")) | length),
       threads: $t}'
}

HARD_RE='should (we|this|it)|what if|\bhow (do|does|will|would|about)\b|could we|\bconsider\b|\binstead\b|alternativ|design|architect|\bapi\b|contract|breaking|backward|security|vulnerab|\bauth|permission|secret|credential|injection|race condition|concurren|deadlock|migration|schema|refactor|\bscope\b|follow.?up|\b(another|parent|child) (mr|pr)\b|\bstack|disagree|\bimpl(y|ies)\b|\bkeywords?\b|not sure|\bi think\b|\bmaybe\b|\bperhaps\b|behavio|performance|\bcache|discuss'
SIMPLE_RE='\btypos?\b|\bnits?\b|nitpick|spelling|misspell|\brename\b|\bnaming\b|whitespace|indent|\bformat|\blint|\bstyle\b|\bunused\b|dead code|wording|\bdocs?\b|null check|\badd (a )?test|trailing|newline|capitaliz|\bhelper\b|\bprivate\b|\bextension\b|\bextract|\bmove (this|it|the)\b|clean code'
QUESTION_RE='\?|\bwhy\b'
FIX_RE='\bsays?\b|\bshould (move|be)\b|\bmove (this|it|the)\b|\brename\b|\bextract|\bhelper\b|\bprivate\b'
FOLLOWUP_RE='public.?ai|skills?/rules?|clean code|\brules?\b|\bimpl(y|ies)\b|\bkeywords?\b'
GENERATED_RE='(^|/)(generated|__generated__|gen|codegen|openapi|orval)/|(^|/)api/(model|models|client)/|\.(generated|gen)\.|\.pb\.|\.d\.ts$'

main "$@"
