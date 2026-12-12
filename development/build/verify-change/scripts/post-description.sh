#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/../../../chains/plan-implement-review/scripts/lib-forge.sh"

body=""
scope=""
number=""
evidence_dir=""
dry_run=false
fallback_file=""
fallback_path=""
fallback_inst=""
gates="[]"
failed=false

usage() {
  cat <<'USAGE'
usage: post-description.sh BODY_FILE SCOPE_JSON NUMBER [--evidence-dir DIR] [--dry-run] [--fallback-file FILE]
Runs the verify gates, then updates the PR/MR description. A failing gate posts nothing.
Gates: check-pr-body.sh BODY_FILE; proof-check.sh BODY_FILE SCOPE_JSON; check-evidence-dir.sh DIR (when --evidence-dir).
Posts with glab (`glab mr update NUMBER --description`) or gh (`gh pr edit NUMBER --body-file`), forge from PIR_FORGE or
the origin url. Title and draft state are never touched. --dry-run runs the gates and stops before the forge call.
When the forge CLI cannot write, copies BODY_FILE to --fallback-file (default BODY_FILE.apply.md or
VERIFY_FALLBACK_FILE), prints apply instructions, stdout includes fallback:{path,instruction}, exit 4.
stdout: {posted, gates: [{name, ok}], fallback?}
exit: 0 posted (or dry-run passed), 1 a gate failed, 2 usage, 4 forge write failed and fallback written
USAGE
}

main() {
  parse_args "$@"
  run_gate check-pr-body "$here/check-pr-body.sh" "$body"
  run_gate proof-check "$here/../../implement/scripts/proof-check.sh" "$body" "$scope"
  [ -z "$evidence_dir" ] || run_gate check-evidence-dir "$here/check-evidence-dir.sh" "$evidence_dir"
  [ "$failed" = false ] || finish false "$EXIT_GATE_FAIL"
  [ "$dry_run" = false ] || finish false "$EXIT_OK"
  post
  finish true "$EXIT_OK"
}

run_gate() {
  local name=$1 ok=true
  shift
  "$@" >&2 || ok=false
  [ "$ok" = true ] || failed=true
  gates=$(jq -c --arg n "$name" --argjson ok "$ok" '. + [{name: $n, ok: $ok}]' <<<"$gates")
}

finish() {
  if [ -n "$fallback_path" ]; then
    jq -nc --argjson posted "$1" --argjson gates "$gates" --arg path "$fallback_path" --arg inst "$fallback_inst" \
      '{posted:$posted, gates:$gates, fallback:{path:$path, instruction:$inst}}'
  else
    jq -nc --argjson posted "$1" --argjson gates "$gates" '{posted: $posted, gates: $gates}'
  fi
  exit "$2"
}

post() {
  local err rc=0
  err=$(mktemp)
  set +e
  (
    set -euo pipefail
    forge_init
    forge_need_cli
    if [ "$FORGE" = gitlab ]; then
      glab mr update "$number" --description "$(cat "$body")" >&2
    else
      gh pr edit "$number" --body-file "$body" >&2
    fi
  ) 2>"$err"
  rc=$?
  set -e
  if [ "$rc" -eq 0 ]; then
    rm -f "$err"
    return 0
  fi
  write_fallback "$err"
  rm -f "$err"
  finish false "$EXIT_FALLBACK"
}

write_fallback() {
  fallback_path="$fallback_file"
  cp "$body" "$fallback_path"
  fallback_inst="Gates passed. Forge write failed. Body is at ${fallback_path}. Apply it with the host PR tool. Do not call gh pr edit when the CLI cannot write."
  printf '%s\n' "$fallback_inst" >&2
  [ ! -s "$1" ] || cat "$1" >&2
}

parse_args() {
  local positional=()
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit "$EXIT_OK" ;;
      --dry-run) dry_run=true; shift ;;
      --evidence-dir) [ "$#" -ge 2 ] || die "$EXIT_USAGE" "--evidence-dir needs a value"; evidence_dir=$2; shift 2 ;;
      --fallback-file) [ "$#" -ge 2 ] || die "$EXIT_USAGE" "--fallback-file needs a value"; fallback_file=$2; shift 2 ;;
      -*) usage >&2; exit "$EXIT_USAGE" ;;
      *) positional+=("$1"); shift ;;
    esac
  done
  [ "${#positional[@]}" -eq 3 ] || { usage >&2; exit "$EXIT_USAGE"; }
  body=${positional[0]} scope=${positional[1]} number=${positional[2]}
  [ -f "$body" ] || die "$EXIT_USAGE" "no such file: $body"
  [ -f "$scope" ] || die "$EXIT_USAGE" "no such file: $scope"
  case "$number" in "" | *[!0-9]*) die "$EXIT_USAGE" "NUMBER must be digits: $number" ;; esac
  [ -n "$fallback_file" ] || fallback_file="${VERIFY_FALLBACK_FILE:-$body.apply.md}"
}

EXIT_OK=0
EXIT_GATE_FAIL=1
EXIT_USAGE=2
EXIT_FALLBACK=4

main "$@"
