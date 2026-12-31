#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/lib-forge.sh"

usage() {
  cat <<'USAGE'
usage: stack-discover.sh [branch | number]
Rebuild the open PR/MR stack from the forge (glab or gh, from origin url), never from a copy.
Follows target-branch to source-branch links from <branch> or PR/MR <number> (default: current branch).
stdout: {target, stack[{number, url, branch, title, base}], forks[]}
stack: bottom-up. stack[0].base is target. Each next base is the branch below.
forks: child branches when the top has more than one open child; the walk stops there.
exit: 0 ok, 2 usage, 3 precondition (no CLI, not authenticated, no open PR/MR for the start)
USAGE
}

main() {
  local list start
  case "${1:-}" in
    -h | --help) usage; exit 0 ;;
    -*) usage >&2; exit 2 ;;
  esac
  [ "$#" -le 1 ] || { usage >&2; exit 2; }
  forge_init
  forge_need_cli
  list=$(forge_list_open) || die 3 "$CLI failed listing open PRs/MRs"
  start=$(start_branch "$list" "${1:-}")
  stack_json "$list" "$start"
}

start_branch() {
  local branch
  case "$2" in
    "") branch=$(git branch --show-current); [ -n "$branch" ] || die 3 "detached HEAD; pass a branch or number" ;;
    *[!0-9]*) branch=$2 ;;
    *) branch=$(jq -r --argjson n "$2" 'map(select(.number == $n)) | .[0].branch // empty' <<<"$1") ;;
  esac
  jq -e --arg b "$branch" 'any(.[]; .branch == $b)' <<<"$1" >/dev/null || die 3 "no open PR/MR for ${2:-$branch}"
  printf '%s' "$branch"
}

stack_json() {
  jq -c --arg b "$2" '
    . as $all
    | def pr($br): $all | map(select(.branch == $br)) | .[0];
    def below($br; $n): if $n == 0 then [] else pr($br) as $p
      | if $p == null then [] else below($p.base; $n - 1) + [$p] end end;
    def kids($br): $all | map(select(.base == $br and .branch != $br)) | sort_by(.number);
    def above($br; $n): kids($br) as $k
      | if $n == 0 or ($k | length) == 0 then {chain: [], forks: []}
        elif ($k | length) > 1 then {chain: [], forks: ($k | map(.branch))}
        else above($k[0].branch; $n - 1) as $r | {chain: ([$k[0]] + $r.chain), forks: $r.forks} end;
    ($all | length) as $n
    | below($b; $n) as $low
    | above($b; $n) as $up
    | {target: $low[0].base, stack: ($low + $up.chain), forks: $up.forks}' <<<"$1"
}

main "$@"
