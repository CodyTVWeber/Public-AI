#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/lib-forge.sh"
. "$here/lib-integrate-stack.sh"

ALLOWED="merge, rebase"

usage() {
  cat <<'USAGE'
usage: integrate-plan.sh [--strategy merge|rebase] [--stack b1,b2,... | --branch b ...] [--depth N] <target>
Plan how HEAD takes in <target> (e.g. origin/main). Never runs the integration.
stdout: {strategy, behind, ahead, conflicts, needed, command[, warning]}
needed: true when behind > 0. command: the exact git command to run (`git merge <target>` or `git rebase <target>`).
warning "rewrites pushed history": strategy rebase and the upstream branch has commits not in <target>.
strategy, first hit wins: --strategy flag | env PIR_INTEGRATE | repo file .ai/integrate (one word) |
  ${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate | merge
Stacked branches: merge the parent into the child.
--stack omitted: the open stack of the current branch comes from stack-discover.sh (forge, never a copy); used when it
  has 2+ branches and no fork. No CLI, no PR/MR, or a fork: the plain single-branch plan.
--stack b1,b2,...  (or repeated --branch) bottom-up: b1 targets <target>, each next targets the one below.
  Adds depth, stack [{branch, target, behind, ahead, conflicts, needed, command[, warning]}] for the first N
  branches, and deferred [branches beyond N], left alone this pass. needed above the bottom is true when
  any lower entry is needed (predicted; nothing is merged yet). Run each command on its own branch, bottom-up.
depth N, first hit wins: --depth | env PIR_INTEGRATE_DEPTH | repo file .ai/integrate-depth |
  ${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate-depth | 3. Integer >= 1, else exit 2.
Target resolution and behind/ahead/conflicts come from branch-behind.sh; run `git fetch origin` first.
exit: 0 ok, 2 usage or bad strategy value, 3 precondition (not a repo, target not found)
USAGE
}

main() {
  local strategy="" target="" depth="" bb
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --strategy) [ "$#" -ge 2 ] || usage_error; strategy=$2; check_strategy "$strategy" "--strategy"; shift 2 ;;
      --stack | --branch) [ "$#" -ge 2 ] || usage_error; add_stack "$2"; shift 2 ;;
      --depth) [ "$#" -ge 2 ] || usage_error; depth=$2; check_depth "$depth" "--depth"; shift 2 ;;
      -*) usage_error ;;
      *) [ -z "$target" ] || usage_error; target=$1; shift ;;
    esac
  done
  [ -n "$target" ] || usage_error
  git_init
  [ -n "$strategy" ] || strategy=$(configured_strategy)
  bb=$("$here/branch-behind.sh" "$target") || exit $?
  [ "${#STACK[@]}" -gt 0 ] || discover_stack
  [ "${#STACK[@]}" -gt 0 ] || { plan_json "$strategy" "$bb"; return 0; }
  [ -n "$depth" ] || depth=$(configured_depth)
  stack_plan "$strategy" "$bb" "$depth"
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
  local head="${3:-HEAD}"
  [ "$1" = rebase ] || return 0
  git rev-parse --verify --quiet "$head@{upstream}" >/dev/null 2>&1 || return 0
  [ "$(git rev-list --count "$2..$head@{upstream}")" -gt 0 ] || return 0
  printf 'rewrites pushed history'
}

main "$@"
