#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
. "$here/lib-forge.sh"
. "$here/lib-mr-extra.sh"
. "$here/lib-mr-diff.sh"

usage() {
  cat <<'USAGE'
usage: mr-watch.sh [number] [--peek] [--reset]
One watch tick: snapshot everything on the PR/MR that can change the code, ticket, or plan, and diff it against
the previous tick (glab or gh). Read-only on the forge. number defaults to the open PR/MR of the current branch.
Snapshot store: $PIR_WATCH_DIR, else <git dir>/pir-watch (untracked). --peek leaves it unchanged; --reset drops it.
stdout: {first, done, actions[], changes[{kind, action, detail}], snapshot{...}}
actions, ordered, each a reaction class:
  fix_ci           pipeline failed (new, new head, or new failed job); Sonar/quality-gate status turned failed
  triage_comments  new or re-answered unresolved human thread (last note not ours); new general note
  integrate        conflicts or behind target (new or worse); commits pushed by someone else
  replan           title, description, ticket key, or target branch changed
  report_only      state, pipeline success, labels, draft, reviewers, approvals changed
Threads whose last note is ours are waiting on a human: kept in snapshot.threads (waiting: true), never an action.
Metadata (title, labels, ...) is baseline on the first tick. Empty actions: sleep. done: merged or closed.
Commits are foreign when the author email differs from git user.email. General notes are always hard: report them.
exit: 0 ok, 2 usage, 3 precondition (no CLI, not authenticated, no PR/MR found)
USAGE
}

main() {
  local n="" peek=0 reset=0 arg
  for arg in "$@"; do
    case "$arg" in
      -h | --help) usage; exit 0 ;;
      --peek) peek=1 ;;
      --reset) reset=1 ;;
      -*) usage >&2; exit 2 ;;
      *[!0-9]*) usage >&2; exit 2 ;;
      *) n=$arg ;;
    esac
  done
  forge_init
  forge_need_cli
  tick "$n" "$peek" "$reset"
}

tick() {
  local n=$1 peek=$2 reset=$3 core extra snap file prev result
  core=$("$here/mr-state.sh" ${n:+"$n"}) || exit $?
  n=$(jq -r .number <<<"$core")
  extra=$(extra_json "$n")
  snap=$(snapshot_json "$core" "$extra")
  file=$(snapshot_file "$n")
  [ "$reset" -eq 0 ] || rm -f "$file"
  prev=null
  [ ! -f "$file" ] || prev=$(cat "$file")
  result=$(diff_json "$prev" "$snap" "$(git config user.email || true)")
  [ "$peek" -eq 1 ] || save_snapshot "$file" "$snap"
  printf '%s\n' "$result"
}

snapshot_file() {
  local dir=${PIR_WATCH_DIR:-$(git rev-parse --absolute-git-dir)/pir-watch}
  mkdir -p "$dir"
  printf '%s/%s-%s.json\n' "$dir" "${PROJECT//\//_}" "$1"
}

save_snapshot() {
  printf '%s\n' "$2" >"$1.tmp"
  mv "$1.tmp" "$1"
}

main "$@"
