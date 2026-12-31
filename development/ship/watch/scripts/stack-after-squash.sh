#!/usr/bin/env bash
set -euo pipefail

parent_ref=""
default=""
remote=origin
target=""
parent=""
mode=keep-both
redeleted="[]"
files="[]"
extra="[]"
conflicts="[]"

main() {
  parse_args "$@"
  git rev-parse --git-dir >/dev/null 2>&1 || die 3 "not a git repo"
  [ -z "$(git status --porcelain --untracked-files=no)" ] || die 2 "working tree not clean"
  local pre
  prepare
  pre=$(git rev-parse HEAD)
  merge_default || finish_conflicted
  redeleted=$(redelete "$pre" | lines_json)
  [ "$redeleted" = "[]" ] || git commit -q --amend --no-edit
  files=$(git diff --name-only "$target...HEAD" | lines_json)
  extra=$(jq -nc --argjson f "$files" --argjson o "$(own_files "$pre" | lines_json)" '$f - $o')
  emit
  [ "$extra" = "[]" ]
}

prepare() {
  local name
  name=$(default_name)
  target="$remote/$name"
  git fetch -q "$remote" "$name" || die 3 "cannot fetch $name from $remote"
  parent=$(fetch_parent)
  ! git diff --quiet "$target" "$parent" || mode=keep-child
}

finish_conflicted() {
  conflicts=$(git diff --name-only --diff-filter=U | lines_json)
  emit
  exit 1
}

merge_default() {
  git merge --no-edit "$target" >&2 && return 0
  resolve_unmerged
  [ -z "$(git diff --name-only --diff-filter=U)" ] || return 1
  git commit -q --no-edit
}

resolve_unmerged() {
  local f
  while IFS= read -r f; do
    ! same_at "$f" || resolve_squashed "$f"
  done < <(git diff --name-only --diff-filter=U)
}

resolve_squashed() {
  local f=$1 base tmp
  base=$(git merge-base HEAD "$parent" 2>/dev/null || true)
  if [ -z "$base" ] || ! git cat-file -e "$base:$f" 2>/dev/null \
    || ! git cat-file -e "HEAD:$f" 2>/dev/null || ! git cat-file -e "$target:$f" 2>/dev/null; then
    keep_child_side "$f"
    return 0
  fi
  tmp=$(mktemp -d)
  git show "$base:$f" >"$tmp/base"
  git show "HEAD:$f" >"$tmp/ours"
  git show "$target:$f" >"$tmp/theirs"
  if git merge-file -p "$tmp/ours" "$tmp/base" "$tmp/theirs" >"$tmp/out"; then
    cat "$tmp/out" >"$f"
    git add -- "$f"
  fi
  rm -rf "$tmp"
}

same_at() {
  [ "$(git rev-parse -q --verify "$target:$1" 2>/dev/null || true)" = "$(git rev-parse -q --verify "$parent:$1" 2>/dev/null || true)" ]
}

keep_child_side() {
  if git cat-file -e "HEAD:$1" 2>/dev/null; then
    git checkout -q --ours -- "$1"
    git add -- "$1"
  else
    git rm -q -f -- "$1"
  fi
}

redelete() {
  local f
  while IFS= read -r f; do
    [ -e "$f" ] || continue
    git rm -q -f -- "$f"
    printf '%s\n' "$f"
  done < <(git diff --name-only --diff-filter=D "$(git merge-base "$1" "$parent")" "$1")
}

own_files() {
  git diff --name-only "$(git merge-base "$1" "$parent")" "$1"
}

fetch_parent() {
  case "$parent_ref" in
    refs/merge-requests/*/head | refs/pull/*/head)
      git fetch -q "$remote" "$parent_ref" || die 3 "cannot fetch $parent_ref from $remote"
      git rev-parse FETCH_HEAD
      ;;
    *)
      git rev-parse -q --verify "$parent_ref^{commit}" || git rev-parse -q --verify "$remote/$parent_ref^{commit}" \
        || die 3 "parent ref not found: $parent_ref"
      ;;
  esac
}

default_name() {
  [ -z "$default" ] || { printf '%s' "$default"; return 0; }
  git symbolic-ref -q --short "refs/remotes/$remote/HEAD" 2>/dev/null | sed "s|^$remote/||" || printf main
}

emit() {
  jq -nc --arg mode "$mode" --arg default "$target" --arg parent "$parent" --argjson redeleted "$redeleted" \
    --argjson files "$files" --argjson extra "$extra" --argjson conflicts "$conflicts" \
    '{mode:$mode,default:$default,parent:$parent,redeleted:$redeleted,files:$files,extra:$extra,conflicts:$conflicts}'
}

lines_json() { jq -Rsc 'split("\n") | map(select(length > 0))'; }

parse_args() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --parent-ref) need_value "$#" "$1"; parent_ref=$2; shift 2 ;;
      --default) need_value "$#" "$1"; default=$2; shift 2 ;;
      --remote) need_value "$#" "$1"; remote=$2; shift 2 ;;
      *) usage >&2; exit 2 ;;
    esac
  done
  [ -n "$parent_ref" ] || { usage >&2; exit 2; }
}

need_value() {
  [ "$1" -ge 2 ] || die 2 "$2 needs a value"
}

usage() {
  cat <<'USAGE'
usage: stack-after-squash.sh --parent-ref REF [--default BRANCH] [--remote NAME]
Run on a stacked child branch after its parent PR/MR was squash-merged. Merges the default branch in; never rebases.
--parent-ref  parent PR head: refs/merge-requests/<n>/head, refs/pull/<n>/head, or a branch. Fetched from the remote
              when it is a forge ref (use it when the parent branch was deleted after merge)
--default     default branch name (default: the remote HEAD, else main)
--remote      remote name (default: origin)
Plain merge. A conflicted file whose default version equals the parent head's is resolved per hunk by a 3-way merge: base =
the file at the child's last merged parent commit, ours = the child, theirs = the default. Child-only lines stay; parent
changes made after the child last merged it come from the default (mode keep-child when the whole diff is empty). A real overlap,
and any other conflict, stops for judgment: keep both sides by hand.
Files the child deleted that the merge re-adds are deleted again. Sanity: files changed vs the default (three-dot)
must all belong to the child.
stdout: {mode: keep-child|keep-both, default, parent, redeleted[], files[], extra[], conflicts[]}
exit: 0 ok, 1 conflicts or extra files, 2 usage or dirty tree, 3 precondition (not a repo, ref not found)
USAGE
}

die() {
  echo "stack-after-squash: $2" >&2
  exit "$1"
}

main "$@"
