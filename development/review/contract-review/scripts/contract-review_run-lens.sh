#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/lib/contract-review_pack.sh"

main() {
  read_args "$@"
  require_dir "$ARG_DIR" "$LABEL"
  require_file "$ARG_CHECKS" "$LABEL"
  local json
  if [ "$ARG_ALL" = true ]; then
    json="$(run_all)"
  else
    json="$(run_one)"
  fi
  printf '%s\n' "$json"
  [ "$(jq -r '.ok' <<<"$json")" = true ]
}

read_args() {
  ARG_DIR=""
  ARG_LENS=""
  ARG_ALL=false
  ARG_CHECKS="$DEFAULT_CHECKS"
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --all) ARG_ALL=true; shift ;;
      --checks)
        [ $# -ge 2 ] || { usage >&2; exit 2; }
        ARG_CHECKS="$2"
        shift 2
        ;;
      -*) usage >&2; exit 2 ;;
      *) assign_pos "$1"; shift ;;
    esac
  done
  finish_args
}

assign_pos() {
  if [ "$ARG_ALL" = false ] && [ -z "$ARG_LENS" ]; then
    ARG_LENS="$1"
  elif [ -z "$ARG_DIR" ]; then
    ARG_DIR="$1"
  else
    usage >&2
    exit 2
  fi
}

finish_args() {
  ARG_DIR="${ARG_DIR%/}"
  if [ "$ARG_ALL" = true ]; then
    [ -n "$ARG_DIR" ] && [ -z "$ARG_LENS" ] || { usage >&2; exit 2; }
    return
  fi
  [ -n "$ARG_DIR" ] && [ -n "$ARG_LENS" ] || { usage >&2; exit 2; }
}

run_one() {
  local spec
  spec="$(jq -c --arg id "$ARG_LENS" '
    .lenses[] | select((.id | tostring) == $id or .name == $id)
  ' "$ARG_CHECKS")"
  [ -n "$spec" ] || { echo "$LABEL: unknown lens: $ARG_LENS" >&2; exit 2; }
  eval_lens "$spec"
}

run_all() {
  local spec results
  results="[]"
  while IFS= read -r spec; do
    results="$(jq -nc --argjson acc "$results" --argjson one "$(eval_lens "$spec")" '$acc + [$one]')"
  done < <(jq -c '.lenses[]' "$ARG_CHECKS")
  jq -nc --argjson lenses "$results" '
    ($lenses | map(.fail) | add // 0) as $fail
    | {lenses: $lenses, fail: $fail, ok: ($fail == 0)}
  '
}

eval_lens() {
  local spec="$1" checks_out check
  checks_out="[]"
  while IFS= read -r check; do
    checks_out="$(jq -nc --argjson acc "$checks_out" --argjson one "$(eval_check "$check")" '$acc + [$one]')"
  done < <(jq -c '.checks[]' <<<"$spec")
  jq -nc --argjson spec "$spec" --argjson checks "$checks_out" '
    ($checks | map(select(.ok == false)) | length) as $fail
    | {id: $spec.id, lens: $spec.name, title: $spec.title, checks: $checks, fail: $fail, ok: ($fail == 0)}
  '
}

eval_check() {
  local check="$1" kind pattern hits files ok
  kind="$(jq -r '.kind' <<<"$check")"
  pattern="$(jq -r '.pattern' <<<"$check")"
  hits="$(grep_hit_sum "$pattern" "$ARG_DIR")"
  files="$(grep_file_count "$pattern" "$ARG_DIR")"
  ok="$(jq -nc --arg kind "$kind" --argjson hits "$hits" --argjson files "$files" '
    if $kind == "present" then $hits > 0
    elif $kind == "absent" then $hits == 0
    elif $kind == "multi-file" then $files < 2
    else false end
  ')"
  jq -nc --argjson check "$check" --argjson hits "$hits" --argjson files "$files" --argjson ok "$ok" '
    {id: $check.id, kind: $check.kind, hits: $hits, files: $files, ok: $ok}
  '
}

usage() {
  cat <<'USAGE'
Usage: contract-review_run-lens.sh LENS DIR [--checks FILE]
       contract-review_run-lens.sh --all DIR [--checks FILE]
LENS is an id (1-10) or name (scope-deliverables).
Kinds: present, absent, multi-file (fail when the pattern hits 2+ files).
Stdout (one): {id, lens, title, checks, fail, ok}
Stdout (--all): {lenses, fail, ok}
Exit: 0 ok, 1 a check failed, 2 usage, 3 missing
USAGE
}

LABEL=contract-review_run-lens
DEFAULT_CHECKS="$here/../references/contract-review_lens-checks.json"
main "$@"
