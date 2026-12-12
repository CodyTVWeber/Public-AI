#!/usr/bin/env bash
set -euo pipefail

DEFAULT_GATE='repo/run-all.sh --changed {base}'
DEFAULT_POLICY='docs/rules/ai-merge-policy.md'
DEFAULT_CI=auto
DECL_REL='.ai/verify.json'
CI_OK=' auto local dispatch '
repo=""

usage() {
  cat <<'EOF'
Usage: verify-change_resolve.sh [--repo DIR] [-h|--help]
Reads .ai/verify.json from DIR (or the git top level, or cwd).
Stdout JSON: {gate,end_gate,merge_policy,ci,ci_workflow,source,quality_gate}
Missing file uses Public-AI defaults (gate repo/run-all.sh --changed {base},
merge_policy docs/rules/ai-merge-policy.md, ci auto). source is default or .ai/verify.json.
quality_gate is ci-log, local-gate, or dispatch.
Exit: 0 ok, 1 invalid file, 2 usage
EOF
}

main() {
  local root decl
  parse_args "$@"
  root=$(root_of "$repo")
  decl="$root/$DECL_REL"
  if [ ! -f "$decl" ]; then
    emit "$(default_cfg "$root")"
    exit "$EXIT_OK"
  fi
  emit_from_file "$root" "$decl"
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit "$EXIT_OK" ;;
      --repo) [ $# -ge 2 ] || { usage >&2; exit "$EXIT_USAGE"; }; repo=$2; shift 2 ;;
      -*) usage >&2; exit "$EXIT_USAGE" ;;
      *) usage >&2; exit "$EXIT_USAGE" ;;
    esac
  done
  if [ -n "$repo" ] && [ ! -d "$repo" ]; then
    echo "verify-change_resolve: no such directory: $repo" >&2
    exit "$EXIT_USAGE"
  fi
}

root_of() {
  if [ -n "$1" ]; then
    (cd "$1" && pwd)
  elif git rev-parse --show-toplevel >/dev/null 2>&1; then
    git rev-parse --show-toplevel
  else
    pwd
  fi
}

default_cfg() {
  jq -nc --arg gate "$DEFAULT_GATE" --arg merge_policy "$1/$DEFAULT_POLICY" --arg ci "$DEFAULT_CI" \
    '{gate:$gate,end_gate:"",merge_policy:$merge_policy,ci:$ci,ci_workflow:"",source:"default"}'
}

emit_from_file() {
  local root="$1" decl="$2" gate end_gate policy_rel ci ci_workflow json
  jq -e 'type == "object"' "$decl" >/dev/null 2>&1 || fail_decl "not a JSON object: $decl"
  gate=$(jq -r '.gate // empty' "$decl")
  end_gate=$(jq -r '.end_gate // empty' "$decl")
  policy_rel=$(jq -r '.merge_policy // empty' "$decl")
  ci=$(jq -r '.ci // empty' "$decl")
  ci_workflow=$(jq -r '.ci_workflow // empty' "$decl")
  [ -n "$gate" ] || gate=$DEFAULT_GATE
  [ -n "$policy_rel" ] || policy_rel=$DEFAULT_POLICY
  [ -n "$ci" ] || ci=$DEFAULT_CI
  case "$CI_OK" in *" $ci "*) ;; *) fail_decl "ci must be auto, local, or dispatch: $ci" ;; esac
  json=$(jq -nc --arg gate "$gate" --arg end_gate "$end_gate" --arg merge_policy "$root/$policy_rel" \
    --arg ci "$ci" --arg ci_workflow "$ci_workflow" --arg source "$DECL_REL" \
    '{gate:$gate,end_gate:$end_gate,merge_policy:$merge_policy,ci:$ci,
      ci_workflow:$ci_workflow,source:$source}')
  emit "$json"
}

quality_of() {
  case "$1" in
    auto) printf '%s\n' ci-log ;;
    local) printf '%s\n' local-gate ;;
    dispatch) printf '%s\n' dispatch ;;
  esac
}

emit() {
  jq -nc --argjson o "$1" --arg q "$(quality_of "$(jq -r .ci <<<"$1")")" '$o + {quality_gate:$q}'
}

fail_decl() {
  printf 'verify-change_resolve: %s\n' "$1" >&2
  exit "$EXIT_FAIL"
}

EXIT_OK=0
EXIT_FAIL=1
EXIT_USAGE=2

main "$@"
