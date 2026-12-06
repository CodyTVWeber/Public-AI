#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/../../../chains/plan-implement-review/scripts/lib-forge.sh"

usage() {
  cat <<'USAGE'
usage: post-description.sh BODY_FILE SCOPE_JSON NUMBER [--evidence-dir DIR] [--dry-run]
Runs the verify gates, then updates the PR/MR description. A failing gate posts nothing.
Gates: check-pr-body.sh BODY_FILE; proof-check.sh BODY_FILE SCOPE_JSON; check-evidence-dir.sh DIR (when --evidence-dir).
Posts with glab (`glab mr update NUMBER --description`) or gh (`gh pr edit NUMBER --body-file`), forge from PIR_FORGE or
the origin url. Title and draft state are never touched. --dry-run runs the gates and stops before the forge call.
stdout: {posted, gates: [{name, ok}]}
exit: 0 posted (or dry-run passed), 1 a gate failed, 2 usage, 3 precondition (not a repo, CLI missing) or forge update failed
USAGE
}

body=""
scope=""
number=""
evidence_dir=""
dry_run=false
gates="[]"
failed=false

main() {
  parse_args "$@"
  run_gate check-pr-body "$here/check-pr-body.sh" "$body"
  run_gate proof-check "$here/../../implement/scripts/proof-check.sh" "$body" "$scope"
  [ -z "$evidence_dir" ] || run_gate check-evidence-dir "$here/check-evidence-dir.sh" "$evidence_dir"
  [ "$failed" = false ] || finish false 1
  [ "$dry_run" = false ] || finish false 0
  post
  finish true 0
}

run_gate() {
  local name=$1 ok=true
  shift
  "$@" >&2 || ok=false
  [ "$ok" = true ] || failed=true
  gates=$(jq -c --arg n "$name" --argjson ok "$ok" '. + [{name: $n, ok: $ok}]' <<<"$gates")
}

finish() {
  jq -nc --argjson posted "$1" --argjson gates "$gates" '{posted: $posted, gates: $gates}'
  exit "$2"
}

post() {
  forge_init
  forge_need_cli
  if [ "$FORGE" = gitlab ]; then
    glab mr update "$number" --description "$(cat "$body")" >&2 || die 3 "glab mr update failed"
  else
    gh pr edit "$number" --body-file "$body" >&2 || die 3 "gh pr edit failed"
  fi
}

parse_args() {
  local positional=()
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --dry-run) dry_run=true; shift ;;
      --evidence-dir) [ "$#" -ge 2 ] || die 2 "--evidence-dir needs a value"; evidence_dir=$2; shift 2 ;;
      -*) usage >&2; exit 2 ;;
      *) positional+=("$1"); shift ;;
    esac
  done
  [ "${#positional[@]}" -eq 3 ] || { usage >&2; exit 2; }
  body=${positional[0]} scope=${positional[1]} number=${positional[2]}
  [ -f "$body" ] || die 2 "no such file: $body"
  [ -f "$scope" ] || die 2 "no such file: $scope"
  case "$number" in "" | *[!0-9]*) die 2 "NUMBER must be digits: $number" ;; esac
}

main "$@"
