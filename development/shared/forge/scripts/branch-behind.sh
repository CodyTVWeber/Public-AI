#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/lib-forge.sh"

usage() {
  cat <<'USAGE'
usage: branch-behind.sh [--head <branch>] <target>
Compare HEAD (or --head <branch>) with <target> (e.g. origin/main) without touching the working tree.
stdout: {target, behind, ahead, conflicts}; with --head also head, the resolved branch ref
behind/ahead: commits in target not in HEAD / in HEAD not in target.
conflicts: true|false from `git merge-tree --write-tree`; null when git is too old or histories are unrelated.
A bare name that is not a ref (target or --head) falls back to origin/<name>. Run `git fetch origin` first for fresh numbers.
exit: 0 ok, 2 usage, 3 precondition (not a repo, target not found)
USAGE
}

head=HEAD
with_head=false
case "${1:-}" in
  -h | --help)
    usage
    exit 0
    ;;
  --head)
    [ "$#" -ge 3 ] || {
      usage >&2
      exit 2
    }
    head=$2
    with_head=true
    shift 2
    ;;
  "" | -*)
    usage >&2
    exit 2
    ;;
esac
[ "$#" -eq 1 ] || {
  usage >&2
  exit 2
}

resolve_ref() {
  if git rev-parse --verify --quiet "$1^{commit}" >/dev/null; then
    printf '%s' "$1"
  elif git rev-parse --verify --quiet "origin/$1^{commit}" >/dev/null; then
    printf 'origin/%s' "$1"
  else
    die 3 "ref not found: $1"
  fi
}

git_init
target=$(resolve_ref "$1")
[ "$with_head" = false ] || head=$(resolve_ref "$head")

counts=$(git rev-list --left-right --count "$target...$head")
behind=${counts%%[[:space:]]*}
ahead=${counts##*[[:space:]]}

rc=0
git merge-tree --write-tree "$head" "$target" >/dev/null 2>&1 || rc=$?
case "$rc" in
  0) conflicts=false ;;
  1) conflicts=true ;;
  *) conflicts=null ;;
esac

jq -nc --arg t "$target" --argjson b "$behind" --argjson a "$ahead" --argjson c "$conflicts" --arg h "$head" --argjson wh "$with_head" \
  '{target: $t, behind: $b, ahead: $a, conflicts: $c} + (if $wh then {head: $h} else {} end)'
