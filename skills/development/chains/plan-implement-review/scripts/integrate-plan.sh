#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/lib-forge.sh"

ALLOWED="merge, rebase"

usage() {
  cat <<'USAGE'
usage: integrate-plan.sh [--strategy merge|rebase] <target>
Plan how HEAD takes in <target> (e.g. origin/main). Never runs the integration.
stdout: {strategy, behind, ahead, conflicts, needed, command[, warning]}
needed: true when behind > 0. command: the exact git command to run (`git merge <target>` or `git rebase <target>`).
warning "rewrites pushed history": strategy rebase and the upstream branch has commits not in <target>.
strategy, first hit wins: --strategy flag | env PIR_INTEGRATE | repo file .ai/integrate (one word) |
  ${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate | merge
Stacked branches: merge the parent into the child.
Target resolution and behind/ahead/conflicts come from branch-behind.sh; run `git fetch origin` first.
exit: 0 ok, 2 usage or bad strategy value, 3 precondition (not a repo, target not found)
USAGE
}

main() {
  local strategy="" target="" bb
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --strategy) [ "$#" -ge 2 ] || usage_error; strategy=$2; check_strategy "$strategy" "--strategy"; shift 2 ;;
      -*) usage_error ;;
      *) [ -z "$target" ] || usage_error; target=$1; shift ;;
    esac
  done
  [ -n "$target" ] || usage_error
  git_init
  [ -n "$strategy" ] || strategy=$(configured_strategy)
  bb=$("$here/branch-behind.sh" "$target") || exit $?
  plan_json "$strategy" "$bb"
}

usage_error() {
  usage >&2
  exit 2
}

check_strategy() {
  case "$1" in
    merge | rebase) return 0 ;;
  esac
  die 2 "integrate strategy must be one of: $ALLOWED (got '$1' from $2)"
}

configured_strategy() {
  local value source
  for source in env repo user; do
    value=$("${source}_strategy")
    [ -n "$value" ] || continue
    check_strategy "$value" "$source config"
    printf '%s' "$value"
    return 0
  done
  printf 'merge'
}

env_strategy() { printf '%s' "${PIR_INTEGRATE:-}"; }

repo_strategy() { read_word "$(git rev-parse --show-toplevel)/.ai/integrate"; }

user_strategy() { read_word "${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate"; }

read_word() {
  [ -f "$1" ] || return 0
  tr -d '[:space:]' <"$1"
}

plan_json() {
  local target warning
  target=$(jq -r .target <<<"$2")
  warning=$(rewrite_warning "$1" "$target")
  jq -c --arg s "$1" --arg w "$warning" --arg cmd "git ${1} ${target}" '
    {strategy: $s, behind: .behind, ahead: .ahead, conflicts: .conflicts, needed: (.behind > 0), command: $cmd}
    + (if $w == "" then {} else {warning: $w} end)' <<<"$2"
}

rewrite_warning() {
  [ "$1" = rebase ] || return 0
  git rev-parse --verify --quiet '@{upstream}' >/dev/null 2>&1 || return 0
  [ "$(git rev-list --count "$2..@{upstream}")" -gt 0 ] || return 0
  printf 'rewrites pushed history'
}

main "$@"
