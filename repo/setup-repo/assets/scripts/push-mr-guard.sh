#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF'
Usage: push-mr-guard.sh --command STRING [--cwd DIR] [--unparsed] [-h|--help]

Agent-neutral core. Takes the shell command an agent is about to run; prints a verdict for
git push, gh pr create and glab mr create, however written (git -C d push, git --no-pager push,
env X=1 git push, sh -c "git push", chained, via a git alias).
  over the hard MR size limit (check-mr-size.sh exit 1)   -> deny
  clean-code errors on the commits being pushed            -> deny, when code-quality-check.sh sits next to this script
    (changed lines in merge-base(HEAD, upstream, else base ref)..HEAD; working tree and untracked files are not read)
  check-mr-size.sh cannot measure (no base ref, crash)    -> ask (never silently allow)
  CLEAN_CODE_SKIP=<non-0> anywhere in the command         -> ask
  no changes to measure (exit 2), or not a push/MR create -> no output
--cwd DIR     directory the command runs in (default: current directory)
--unparsed    the caller could not parse its own input; the command text is scanned coarsely
Parses commands with git-scan.sh (node); without it a coarser regex decides what counts as a push.
Stdout: first line `ask` or `deny`; the following lines are the reason. Nothing = allow.
Exit: 0 allow, 1 deny, 3 ask, 2 usage
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/push-mr-guard.sh reads hook JSON on stdin).
EOF
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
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
[ -z "$cwd" ] || cd "$cwd" 2>/dev/null || exit 0

ask() {
  printf 'ask\n%s\n' "$1"
  exit 3
}

deny() {
  printf 'deny\n%s\n' "$1"
  exit 1
}

case "$command_text" in
  *push*|*create*|*send-pack*|*SKIP=*) ;;
  *) exit 0 ;;
esac

scan_flags=()
[ "$unparsed" -eq 1 ] && scan_flags+=(--unparsed)
if ! tags="$(node "$here/gitscan/main.mjs" "${scan_flags[@]+"${scan_flags[@]}"}" "$command_text" 2>/dev/null)"; then
  if printf '%s' "$command_text" | grep -E 'CLEAN_CODE_SKIP=|git[^|;&]*[[:space:]]push|(gh[[:space:]]+pr|glab[[:space:]]+mr)[[:space:]]+create' >/dev/null; then
    tags="push"
    printf '%s' "$command_text" | grep -E 'CLEAN_CODE_SKIP=[^0[:space:]]' >/dev/null && tags="push
deny:skip"
  else
    exit 0
  fi
fi

has() { printf '%s\n' "$tags" | grep -x -- "$1" >/dev/null; }

if has deny:skip; then
  ask "CLEAN_CODE_SKIP bypasses the clean-code and MR-size gates. Confirm the user wants to skip them for this command."
fi

{ has push || has push-like || has mr-create; } || exit 0

pushed_base() {
  local base
  git merge-base HEAD '@{u}' 2>/dev/null && return 0
  base="$("$here/check-mr-size.sh" --print-base 2>/dev/null)" || return 1
  git merge-base "$base" HEAD 2>/dev/null
}

clean_code_gate() {
  local analyzer="$here/code-quality-check.sh" merge_base out head
  [ -x "$analyzer" ] || return 0
  merge_base="$(pushed_base)" || return 0
  head="$(git rev-parse --verify --quiet HEAD)" || return 0
  [ "$merge_base" = "$head" ] && return 0
  out="$("$analyzer" --range "$merge_base..HEAD" 2>&1 >/dev/null)" && return 0
  deny "$out
Fix the clean-code errors on the commits being pushed before pushing."
}

out="$("$here/check-mr-size.sh" 2>&1)"
rc=$?
case "$rc" in
  0|2) clean_code_gate ;;
  1)
    deny "$out
Split this work into smaller MRs before pushing, or ask the user to run it with CLEAN_CODE_SKIP=1 themselves."
    ;;
  *)
    ask "MR size check could not run (exit $rc): ${out:0:200}. Confirm before pushing."
    ;;
esac
exit 0
