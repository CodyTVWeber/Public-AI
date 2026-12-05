#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: detect-tracker.sh [--remote URL] [--clis LIST] [--dir REPO]   (-h|--help)
Picks the issue tracker. Stdout JSON: {tracker, how}
  tracker  jira | gitlab | github | linear | none
  how      config | remote | cli | none
Order
  config  env AI_TRACKER, else `git config ai.tracker` (value is one of the trackers above)
  remote  host of --remote (default: origin URL): github, gitlab, linear, atlassian or jira in the host
  cli     --clis LIST (comma list, default: glab and gh found on PATH): glab alone = gitlab, gh alone = github
  none    nothing matched
Exit: 0 ok, 2 usage
USAGE
}

TRACKERS=" jira gitlab github linear none "

emit() { jq -n --arg tracker "$1" --arg how "$2" '{tracker:$tracker, how:$how}'; }

valid() { [[ "$TRACKERS" == *" $1 "* ]]; }

from_config() {
  local v="${AI_TRACKER:-}"
  [[ -n "$v" ]] || v="$(git -C "$1" config --get ai.tracker 2>/dev/null || true)"
  valid "$v" && printf '%s' "$v" || true
}

from_remote() {
  local host
  host="$(sed -E 's#^[a-z+]+://([^@/]*@)?##; s#^[^@]*@##; s#[:/].*$##' <<<"$1" | tr '[:upper:]' '[:lower:]')"
  case "$host" in
    *github*) echo github ;;
    *gitlab*) echo gitlab ;;
    *linear*) echo linear ;;
    *atlassian*|*jira*) echo jira ;;
  esac
}

installed_clis() {
  local c out=()
  for c in glab gh; do command -v "$c" >/dev/null 2>&1 && out+=("$c"); done
  (IFS=,; printf '%s' "${out[*]:-}")
}

from_clis() {
  local g=0 h=0
  [[ ",$1," == *,glab,* ]] && g=1
  [[ ",$1," == *,gh,* ]] && h=1
  (( g + h == 1 )) || return 0
  (( g )) && echo gitlab || echo github
}

main() {
  local remote="" clis="" dir="." have_clis=0 t
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --remote) remote="${2:-}"; shift 2 ;;
      --clis) clis="${2:-}"; have_clis=1; shift 2 ;;
      --dir) dir="${2:-}"; shift 2 ;;
      *) usage >&2; exit 2 ;;
    esac
  done
  t="$(from_config "$dir")"
  [[ -z "$t" ]] || { emit "$t" config; exit 0; }
  [[ -n "$remote" ]] || remote="$(git -C "$dir" remote get-url origin 2>/dev/null || true)"
  t="$(from_remote "$remote")"
  [[ -z "$t" ]] || { emit "$t" remote; exit 0; }
  (( have_clis )) || clis="$(installed_clis)"
  t="$(from_clis "$clis")"
  [[ -z "$t" ]] || { emit "$t" cli; exit 0; }
  emit none none
}

main "$@"
