#!/usr/bin/env bash
set -euo pipefail

DEFAULT_GATE='repo/run-all.sh --changed {base}'
DEFAULT_POLICY='docs/rules/ai-merge-policy.md'
DEFAULT_CI=auto
DEFAULT_PROFILE=app
DECL_REL='.ai/verify.json'
CI_OK=' auto local dispatch '
PROFILE_OK=' docs static-site app '
UI_OK=' none lite full '
repo=""

usage() {
  cat <<'EOF'
Usage: verify-change_resolve.sh [--repo DIR] [-h|--help]
Reads .ai/verify.json from DIR (or the git top level, or cwd).
Stdout JSON: {gate,end_gate,merge_policy,ci,ci_workflow,source,quality_gate,
  profile,default_chain,ui_verify}
Missing file uses Public-AI defaults (gate repo/run-all.sh --changed {base},
merge_policy docs/rules/ai-merge-policy.md, ci auto, profile app, ui_verify full).
source is default or .ai/verify.json. quality_gate is ci-log, local-gate, or dispatch.
profile is docs, static-site, or app. ui_verify is none, lite, or full (defaults
from profile). default_chain is a JSON array of phases. Explicit user chains
override these defaults for one run.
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

emit_from_file() {
  local root="$1" decl="$2" cfg
  jq -e 'type == "object"' "$decl" >/dev/null 2>&1 || fail_decl "not a JSON object: $decl"
  cfg=$(cfg_from_decl "$root" "$decl") || exit $?
  emit "$cfg"
}

emit() {
  local base="$1" profile ci ui chain
  profile=$(jq -r .profile <<<"$base")
  ci=$(jq -r .ci <<<"$base")
  ui=$(jq -r .ui_verify <<<"$base")
  [ -n "$ui" ] || ui=$(default_ui "$profile")
  chain=$(chain_for "$profile" "$ci")
  jq -nc --argjson o "$base" --arg q "$(quality_of "$ci")" --arg ui "$ui" --argjson chain "$chain" \
    '$o + {quality_gate:$q,ui_verify:$ui,default_chain:$chain}'
}

default_cfg() {
  jq -nc --arg gate "$DEFAULT_GATE" --arg merge_policy "$1/$DEFAULT_POLICY" \
    --arg ci "$DEFAULT_CI" --arg profile "$DEFAULT_PROFILE" \
    '{gate:$gate,end_gate:"",merge_policy:$merge_policy,ci:$ci,ci_workflow:"",
      source:"default",profile:$profile,ui_verify:""}'
}

cfg_from_decl() {
  local root="$1" decl="$2" gate end_gate policy_rel ci ci_workflow profile ui_verify
  gate=$(jq -r '.gate // empty' "$decl")
  end_gate=$(jq -r '.end_gate // empty' "$decl")
  policy_rel=$(jq -r '.merge_policy // empty' "$decl")
  ci=$(jq -r '.ci // empty' "$decl")
  ci_workflow=$(jq -r '.ci_workflow // empty' "$decl")
  profile=$(jq -r '.profile // empty' "$decl")
  ui_verify=$(jq -r '.ui_verify // empty' "$decl")
  [ -n "$gate" ] || gate=$DEFAULT_GATE
  [ -n "$policy_rel" ] || policy_rel=$DEFAULT_POLICY
  [ -n "$ci" ] || ci=$DEFAULT_CI
  [ -n "$profile" ] || profile=$DEFAULT_PROFILE
  require_enum "$CI_OK" "$ci" "ci must be auto, local, or dispatch: $ci"
  require_enum "$PROFILE_OK" "$profile" "profile must be docs, static-site, or app: $profile"
  [ -z "$ui_verify" ] || require_enum "$UI_OK" "$ui_verify" "ui_verify must be none, lite, or full: $ui_verify"
  jq -nc --arg gate "$gate" --arg end_gate "$end_gate" --arg merge_policy "$root/$policy_rel" \
    --arg ci "$ci" --arg ci_workflow "$ci_workflow" --arg source "$DECL_REL" \
    --arg profile "$profile" --arg ui_verify "$ui_verify" \
    '{gate:$gate,end_gate:$end_gate,merge_policy:$merge_policy,ci:$ci,
      ci_workflow:$ci_workflow,source:$source,profile:$profile,ui_verify:$ui_verify}'
}

require_enum() {
  case "$1" in *" $2 "*) ;; *) fail_decl "$3" ;; esac
}

chain_for() {
  local profile="$1" ci="$2"
  case "$profile" in
    docs) chain_docs "$ci" ;;
    static-site) chain_static "$ci" ;;
    *) jq -nc '["align","plan","implement","review","verify","watch","deploy","monitor"]' ;;
  esac
}

chain_docs() {
  if [ "$1" = local ]; then
    jq -nc '["align","plan","implement","review","verify"]'
  else
    jq -nc '["align","plan","implement","review","verify","watch"]'
  fi
}

chain_static() {
  if [ "$1" = local ]; then
    jq -nc '["align","implement","verify"]'
  else
    jq -nc '["align","implement","verify","watch"]'
  fi
}

default_ui() {
  case "$1" in
    docs) printf '%s\n' none ;;
    static-site) printf '%s\n' lite ;;
    *) printf '%s\n' full ;;
  esac
}

quality_of() {
  case "$1" in
    auto) printf '%s\n' ci-log ;;
    local) printf '%s\n' local-gate ;;
    dispatch) printf '%s\n' dispatch ;;
  esac
}

fail_decl() {
  printf 'verify-change_resolve: %s\n' "$1" >&2
  exit "$EXIT_FAIL"
}

EXIT_OK=0
EXIT_FAIL=1
EXIT_USAGE=2

main "$@"
