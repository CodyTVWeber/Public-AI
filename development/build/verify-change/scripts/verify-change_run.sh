#!/usr/bin/env bash
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
resolve="$here/verify-change_resolve.sh"
pyramid="$here/check-pyramid.sh"
requirements="$here/verify-change_check-requirements.sh"
body_check="$here/check-pr-body.sh"
evidence_check="$here/check-evidence-dir.sh"
plan_dir_sh="$here/plan-dir.sh"
post="$here/post-description.sh"

repo=""
plan=""
base="HEAD"
body=""
scope=""
number=""
dry_run=false
fallback_file=""
steps="[]"
failed=false
config="{}"

usage() {
  cat <<'EOF'
Usage: verify-change_run.sh --plan PLAN [--repo DIR] [--base REF] [--body FILE]
       [--scope FILE] [--number N] [--dry-run] [--fallback-file FILE]
Runs verify gates for the repo: pyramid, requirements sidecar, declared gate,
end_gate, evidence dir when that folder exists, PR body, then post-description
unless --dry-run.
Does not create a plan folder or kinds.json.
Stdout JSON: {ok,config,steps:[{name,ok,...}]}
Exit: 0 all steps ok, 1 a step failed, 2 usage, 4 post fallback (forge write failed)
EOF
}

main() {
  parse_args "$@"
  [ -n "$repo" ] || repo=$(cd "$(dirname "$plan")" && git rev-parse --show-toplevel 2>/dev/null || pwd)
  config=$("$resolve" --repo "$repo") || finish false "$EXIT_FAIL"
  add_step resolve true "$(jq -nc --argjson c "$config" '{config:$c}')"
  run_cmd check-pyramid "$pyramid" "$plan"
  stop_if_failed
  run_cmd check-requirements "$requirements" "$plan" --run
  stop_if_failed
  run_repo_cmd gate "$(jq -r .gate <<<"$config")"
  stop_if_failed
  run_repo_cmd end_gate "$(jq -r .end_gate <<<"$config")"
  stop_if_failed
  run_evidence
  stop_if_failed
  run_body
  stop_if_failed
  run_post
}

stop_if_failed() {
  [ "$failed" = false ] || finish false "$EXIT_FAIL"
}

run_cmd() {
  local name=$1 out rc extra
  shift
  extra=$(jq -nc --arg c "$*" '{command:$c}')
  set +e
  out=$("$@" 2>&1)
  rc=$?
  set -e
  extra=$(jq -c --arg o "$out" '. + {output:$o}' <<<"$extra")
  if [ "$rc" -eq "$EXIT_OK" ]; then add_step "$name" true "$extra"; else add_step "$name" false "$extra"; fi
}

run_repo_cmd() {
  local name=$1 cmd=$2
  [ -n "$cmd" ] || return 0
  cmd=${cmd//\{base\}/$base}
  run_cmd "$name" bash -c "cd \"$repo\" && $cmd"
}

run_evidence() {
  local json dir
  json=$("$plan_dir_sh" "$plan" 2>/dev/null) || return 0
  dir=$(jq -r .dir <<<"$json")
  [ -d "$dir" ] || return 0
  run_cmd check-evidence-dir "$evidence_check" --allow-pending "$dir"
}

run_body() {
  [ -n "$body" ] || return 0
  run_cmd check-pr-body "$body_check" --repo "$repo" "$body"
}

run_post() {
  local args
  if [ "$dry_run" = true ] || [ -z "$body" ] || [ -z "$number" ]; then
    finish true "$EXIT_OK"
  fi
  [ -n "$scope" ] || { echo "verify-change_run: --scope required to post" >&2; exit "$EXIT_USAGE"; }
  args=("$post" "$body" "$scope" "$number")
  [ -z "$fallback_file" ] || args+=(--fallback-file "$fallback_file")
  run_cmd post-description "${args[@]}"
  stop_if_failed
  finish true "$EXIT_OK"
}

add_step() {
  local payload
  payload=$(jq -nc --arg n "$1" --argjson ok "$2" --argjson extra "${3:-{\}}" \
    '{name:$n,ok:$ok} + $extra')
  steps=$(jq -c --argjson p "$payload" '. + [$p]' <<<"$steps")
  [ "$2" = true ] || failed=true
}

finish() {
  jq -nc --argjson ok "$1" --argjson config "$config" --argjson steps "$steps" \
    '{ok:$ok,config:$config,steps:$steps}'
  exit "$2"
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit "$EXIT_OK" ;;
      --repo) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; repo=$2; shift 2 ;;
      --plan) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; plan=$2; shift 2 ;;
      --base) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; base=$2; shift 2 ;;
      --body) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; body=$2; shift 2 ;;
      --scope) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; scope=$2; shift 2 ;;
      --number) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; number=$2; shift 2 ;;
      --fallback-file) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; fallback_file=$2; shift 2 ;;
      --dry-run) dry_run=true; shift ;;
      -*) usage >&2; exit "$EXIT_USAGE" ;;
      *) usage >&2; exit "$EXIT_USAGE" ;;
    esac
  done
  [ -n "$plan" ] || { usage >&2; exit "$EXIT_USAGE"; }
  [ -f "$plan" ] || { echo "verify-change_run: no such plan: $plan" >&2; exit "$EXIT_USAGE"; }
}

EXIT_OK=0
EXIT_FAIL=1
EXIT_USAGE=2

main "$@"
