#!/usr/bin/env bash
set -euo pipefail
here=${BASH_SOURCE[0]%/*}
[ "$here" != "${BASH_SOURCE[0]}" ] || here=.
here=$(cd "$here" && pwd)
here_real=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
forge=$(cd "$here_real/../../../shared/forge/scripts" && pwd)
. "$forge/lib-forge.sh"
. "$here/lib-mr-extra.sh"
. "$here/lib-mr-diff.sh"
. "$here/lib-mr-wait.sh"

usage() {
  cat <<'USAGE'
usage: mr-watch.sh [number] [--peek] [--reset] [--min S] [--max-running S] [--max-idle S] [--step S]
       [--draft-min S] [--draft-max-running S] [--draft-max-idle S] [--draft-step S]
       mr-watch.sh resolve <number> <thread-id> <sha>
       mr-watch.sh reopen <number> <thread-id>
One watch tick: snapshot everything on the PR/MR that can change the code, ticket, or plan, and diff it against
the previous tick (glab or gh). Read-only on the forge. number defaults to the open PR/MR of the current branch.
Snapshot store: $PIR_WATCH_DIR, else <git dir>/pir-watch (untracked). --peek leaves it unchanged; --reset drops it.
stdout: {first, done, actions[], changes[{kind, action, detail}], snapshot{...}, next_wait_s}
next_wait_s: seconds to sleep before the next tick. First tick or any change: --min (30). Quiet tick: previous
  wait plus --step (30), floor --min, cap --max-running (120) while the pipeline is running or pending, else --max-idle (300).
  Draft PR/MR: the --draft-* flags instead (300, 300, 900, 3600). Draft to ready is a change, so ready starts tight.
  The previous wait is kept next to the snapshot (--peek leaves it, --reset drops it). Flags are positive seconds.
actions, ordered, each a reaction class:
  fix_ci           pipeline failed (new, new head, or new failed job); Sonar/quality-gate status turned failed
  triage_comments  new or re-answered unresolved human thread (last note lacks our attribution prefix); new general note
  integrate        conflicts or behind target (new or worse); commits pushed by someone else
  replan           title, description, ticket key, or target branch changed
  report_only      state, pipeline success, labels, draft, reviewers, approvals changed
Ours = last note body starts with `🤖 _Posted by <agent> (AI)` and its `on behalf of @<user>` (if any) names the forge user (case-insensitive, `.` = `-`); another user's AI note is a human note; no clause stays ours. The author name never makes a note ours (agents post with the human's token). Ours = waiting on a human: kept in snapshot.threads (waiting: true), never an action. Every tick re-reads all unresolved threads; the first tick reports every open one.
Metadata (title, labels, ...) is baseline on the first tick. Empty actions: sleep. done: merged or closed.
Commits are foreign when the author email differs from git user.email. General notes are always hard: report them.
  thread_reopened  (triage_comments) a thread we or anyone resolved is unresolved again; never re-resolve without a new fix
  thread_resolved  (report_only) a thread left the unresolved list
  resolved_fix_failed (triage_comments) the pipeline of the sha we resolved a thread on failed: reopen and reply
resolve / reopen: the only writes. resolve marks the thread resolved and records {thread-id: sha} next to the
snapshot; reopen undoes it. Call resolve only after the push and the attributed reply (docs: comment-triage).
exit: 0 ok, 2 usage, 3 precondition (no CLI, not authenticated, no PR/MR found)
USAGE
}

main() {
  local n="" peek=0 reset=0
  case "${1:-}" in resolve | reopen) thread_cmd "$@"; return ;; esac
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h | --help) usage; exit 0 ;;
      --peek) peek=1 ;;
      --reset) reset=1 ;;
      --min) take_seconds WAIT_MIN "$@"; shift ;;
      --max-running) take_seconds WAIT_MAX_RUNNING "$@"; shift ;;
      --max-idle) take_seconds WAIT_MAX_IDLE "$@"; shift ;;
      --step) take_seconds WAIT_STEP "$@"; shift ;;
      --draft-min) take_seconds DRAFT_MIN "$@"; shift ;;
      --draft-max-running) take_seconds DRAFT_MAX_RUNNING "$@"; shift ;;
      --draft-max-idle) take_seconds DRAFT_MAX_IDLE "$@"; shift ;;
      --draft-step) take_seconds DRAFT_STEP "$@"; shift ;;
      -*) usage >&2; exit 2 ;;
      *[!0-9]*) usage >&2; exit 2 ;;
      *) n=$1 ;;
    esac
    shift
  done
  forge_init
  forge_need_cli
  export PIR_FORGE_READY="$FORGE $CLI" PIR_PROJECT_READY="$PROJECT"
  tick "$n" "$peek" "$reset"
}

take_seconds() {
  local var=$1
  [ "$#" -ge 3 ] || { usage >&2; exit 2; }
  check_seconds "$2" "$3"
  printf -v "$var" '%s' "$3"
}

tick() {
  local n=$1 peek=$2 reset=$3 core extra snapshot file prev result wait
  core=$("$here/mr-state.sh" ${n:+"$n"}) || exit $?
  n=$(jq -r .number <<<"$core")
  file=$(snapshot_file "$n")
  extra=$(extra_json "$n" "$(ours_json "$file")")
  snapshot=$(snapshot_json "$core" "$extra")
  [ "$reset" -eq 0 ] || rm -f "$file" "$(ours_file "$file")" "$(wait_file "$file")"
  prev=null
  [ ! -f "$file" ] || prev=$(<"$file")
  PREV_WAIT=$(previous_wait "$file")
  result=$(diff_json "$prev" "$snapshot" "$(git config user.email || true)")
  wait=${result##*\"next_wait_s\":}
  wait=${wait%\}}
  [ "$peek" -eq 1 ] || { save_snapshot "$file" "$snapshot"; save_wait "$file" "$wait"; }
  printf '%s\n' "$result"
}

thread_cmd() {
  local verb=$1 n id sha file
  shift
  n=${1:-} id=${2:-} sha=${3:-}
  case "$n" in "" | *[!0-9]*) usage >&2; exit 2 ;; esac
  [ -n "$id" ] || { usage >&2; exit 2; }
  [ "$verb" = reopen ] || [ -n "$sha" ] || { usage >&2; exit 2; }
  forge_init
  forge_need_cli
  file=$(ours_file "$(snapshot_file "$n")")
  if [ "$verb" = resolve ]; then
    forge_resolve_thread "$n" "$id" || die 3 "could not resolve thread $id"
    jq -c --arg id "$id" --arg sha "$sha" '. + {($id): $sha}' <<<"$(ours_json "$(snapshot_file "$n")")" >"$file.tmp"
  else
    forge_reopen_thread "$n" "$id" || die 3 "could not reopen thread $id"
    jq -c --arg id "$id" 'del(.[$id])' <<<"$(ours_json "$(snapshot_file "$n")")" >"$file.tmp"
  fi
  mv "$file.tmp" "$file"
  jq -nc --arg v "$verb" --arg id "$id" --arg sha "$sha" '{($v): $id, sha: $sha}'
}

ours_file() {
  printf '%s.resolved.json\n' "${1%.json}"
}

ours_json() {
  local file
  file=$(ours_file "$1")
  if [ -f "$file" ]; then printf '%s\n' "$(<"$file")"; else echo '{}'; fi
}

snapshot_file() {
  local dir=${PIR_WATCH_DIR:-$(git rev-parse --absolute-git-dir)/pir-watch}
  [ -d "$dir" ] || mkdir -p "$dir"
  printf '%s/%s-%s.json\n' "$dir" "${PROJECT//\//_}" "$1"
}

save_snapshot() {
  printf '%s\n' "$2" >"$1.tmp"
  mv "$1.tmp" "$1"
}

main "$@"
