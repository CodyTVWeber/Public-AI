#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'USAGE'
Usage: post-git-check.sh --command STRING [--cwd DIR] [--unparsed] [-h|--help]

Agent-neutral core, run after a shell command finished. The git command has already run; this never undoes it.
  git commit       clean-code analyzer on the commit's changed lines (code-quality-check.sh
                   --range PARENT..HEAD, so the working tree never counts; a merge commit: its
                   conflict-resolved files), subject over POST_GIT_SUBJECT_MAX chars (default 72),
                   MR size over the soft or hard budget
  git push         reminder to keep exactly one PR/MR for the branch (pr-find.sh when installed)
                   and to run the watch skill until the pipeline is green
  git merge, pull  conflicts left in the tree, or the analyzer on conflict-resolved files
  anything else    no output
--cwd DIR     directory the command ran in (default: current directory)
--unparsed    the caller could not parse its input; COMMAND is scanned coarsely
Stdout: the findings as plain text for the agent to read; nothing when clean. Analyzer errors
are findings too: exit is 0 always, so a finished commit never forces a follow-up commit; the
errors are fixed in the next planned change and the push gate re-checks them.
Env: POST_GIT_SKIP=1, CLEAN_CODE_SKIP=1 or CC_SKIP=1 skip the check.
Needs jq, node and git-scan.sh next to this script; any missing piece exits 0.
Exit: 0 always (2 only for a usage error)
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/post-git-check.sh, PostToolUse on Bash).
USAGE
}

command_text=""
cwd=""
unparsed=0
have_command=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --command) [ $# -ge 2 ] || { usage >&2; exit 2; }; command_text="$2"; have_command=1; shift ;;
    --cwd) [ $# -ge 2 ] || { usage >&2; exit 2; }; cwd="$2"; shift ;;
    --unparsed) unparsed=1 ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
[ "$have_command" -eq 1 ] || { usage >&2; exit 2; }

SUBJECT_MAX="${POST_GIT_SUBJECT_MAX:-72}"
EMPTY_TREE="4b825dc642cb6eb9a060e54bf8d69288fbee4904"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
errors=""
notes=""
TAB="$(printf '\t')"

add_note() { notes="${notes:+$notes
}$1"; }
add_error() { errors="${errors:+$errors
}$1"; }

skipped() {
  [ "${POST_GIT_SKIP:-0}" = 1 ] || [ "${CLEAN_CODE_SKIP:-0}" = 1 ] || [ "${CC_SKIP:-0}" = 1 ]
}

has() { printf '%s\n' "$tags" | grep -x -- "$1" >/dev/null; }

first_parent_base() {
  git rev-parse --verify --quiet HEAD^1 >/dev/null && { echo "HEAD^1"; return; }
  echo "$EMPTY_TREE"
}

commit_files() {
  if git rev-parse --verify --quiet HEAD^2 >/dev/null; then
    git diff-tree --cc -r --name-only --no-commit-id HEAD
  else
    git diff-tree -r --name-only --no-commit-id --root HEAD
  fi
}

analyzer_findings() {
  local base="$1" files="$2" analyzer="$here/code-quality-check.sh"
  [ -x "$analyzer" ] && [ -n "$files" ] || return 0
  "$analyzer" --range "$base..HEAD" 2>/dev/null | jq -r --arg files "$files" '
    ($files | split("\n")) as $set
    | .findings[] | select(.file as $f | $set | index($f))
    | "\(.severity)\t\(.file):\(.line) [\(.rule)] \(.message)"' 2>/dev/null
}

report_findings() {
  local findings="$1" line
  [ -n "$findings" ] || return 0
  while IFS= read -r line; do
    case "$line" in
      error*) add_error "${line#*$TAB}" ;;
      *) add_note "clean-code warning: ${line#*$TAB}" ;;
    esac
  done <<<"$findings"
}

check_subject() {
  local subject
  subject="$(git log -1 --format=%s 2>/dev/null)" || return 0
  [ "${#subject}" -le "$SUBJECT_MAX" ] && return 0
  add_note "Commit subject is ${#subject} chars; keep it at $SUBJECT_MAX or fewer (rules/small-mrs.md): amend or follow up with a shorter one."
}

check_size() {
  local out rc
  [ -x "$here/check-mr-size.sh" ] || return 0
  out="$("$here/check-mr-size.sh" 2>&1)"
  rc=$?
  if [ "$rc" -eq 1 ]; then
    line="$(printf '%s\n' "$out" | grep -m1 '^BLOCKED ' || printf '%s\n' "$out" | head -1)"
    add_note "MR is over the hard size budget: $line. Split it before pushing."
  elif [ "$rc" -eq 0 ] && printf '%s\n' "$out" | grep '^WARN ' >/dev/null; then
    line="$(printf '%s\n' "$out" | grep -m1 '^WARN ')"
    add_note "MR is over the soft size budget: $line. Say why it cannot be split, or split it."
  fi
  return 0
}

after_commit() {
  git rev-parse --verify --quiet HEAD >/dev/null || return 0
  check_subject
  report_findings "$(analyzer_findings "$(first_parent_base)" "$(commit_files)")"
  check_size
}

find_pr_find() {
  local root candidate
  root="$(git rev-parse --show-toplevel)"
  for candidate in "$root/.ai/skills/forge/scripts/pr-find.sh" "$root/.claude/skills/forge/scripts/pr-find.sh" "$root/development/shared/forge/scripts/pr-find.sh" "$root/skills/development/shared/forge/scripts/pr-find.sh"; do
    [ -x "$candidate" ] && { printf '%s' "$candidate"; return; }
  done
}

after_push() {
  local branch finder
  branch="$(git branch --show-current 2>/dev/null)"
  finder="$(find_pr_find)"
  if [ -n "$finder" ]; then
    add_note "Pushed ${branch:-HEAD}. Ensure exactly one PR/MR exists for it: run '$finder ${branch:-<branch>}' (read-only; reuse the open one, open one only when none exists), then run the watch skill until the pipeline is green."
  else
    add_note "Pushed ${branch:-HEAD}. Ensure exactly one PR/MR exists for it (reuse the open one, open one only when none exists), then run the watch skill until the pipeline is green."
  fi
}

after_merge() {
  local unmerged
  unmerged="$(git diff --name-only --diff-filter=U 2>/dev/null)"
  if [ -n "$unmerged" ]; then
    add_note "Conflicts remain in: $(printf '%s' "$unmerged" | paste -sd' ' -). Resolve them, then git add and git commit; the commit check runs on the resolved files."
    return 0
  fi
  git rev-parse --verify --quiet HEAD^2 >/dev/null || return 0
  report_findings "$(analyzer_findings HEAD^1 "$(commit_files)")"
}

error_intro() {
  printf 'clean-code errors in the work you just committed. The commit stands: fold the fixes into your next planned change instead of committing again just for them (the push gate re-checks):\n%s' "$errors"
}

emit_result() {
  local context="$notes"
  [ -n "$errors" ] && context="$(error_intro)${notes:+
$notes}"
  [ -n "$context" ] || exit 0
  printf '%s\n' "$context"
}

case "$command_text" in *git*|*merge*|*pull*) ;; *) exit 0 ;; esac
skipped && exit 0
[ -x "$here/git-scan.sh" ] || exit 0
scan_flags=()
[ "$unparsed" -eq 0 ] || scan_flags+=(--unparsed)
tags="$(node "$here/gitscan/main.mjs" "${scan_flags[@]+"${scan_flags[@]}"}" "$command_text" 2>/dev/null)" || exit 0
[ -n "$tags" ] || exit 0
cd "${cwd:-.}" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

has commit && after_commit
{ has merge || has pull; } && after_merge
has push && after_push
emit_result
