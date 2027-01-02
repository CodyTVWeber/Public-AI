#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF2'
Usage: git-approval-guard.sh --command STRING [--cwd DIR] [--unparsed] [-h|--help]

Agent-neutral core. Takes the shell command an agent is about to run; prints a verdict.
  Clean git commit; git push to a non-default (feature) branch; gh/glab PR/MR create
      -> allow (cadence: shared/commit-and-ship.md — push every commit to the feature branch;
         default branch only via merge)
  Push whose target is the default branch (main/master, HEAD:main, refspecs, --all, --mirror,
  or bare/HEAD push while checked out on the default branch or detached);
  git merge / cherry-pick / revert / am / rebase -x / commit-tree / update-ref / send-pack /
  submodule foreach; odd or wrapped push/commit spellings; forge merge and api writes; opaque
  spellings (unknown git subcommand, runtime-built command word, text piped into a shell)
      -> ask (low-risk/no-risk still allow forge merge when the parse is clean)
  --no-verify (also --no-v... abbreviations) on commit, push, merge, cherry-pick, revert, am, pull,
  rebase; -n on commit or am; any core.hooksPath write (git -c, git config, GIT_CONFIG_KEY_n,
  GIT_CONFIG_PARAMETERS, --config-env); CLEAN_CODE_SKIP=<non-0>, SKIP=..., HUSKY=0 on a gated command
      -> deny
  force/delete push in a low-risk or no-risk repo -> deny; elsewhere -> ask
  anything else -> no output
--command STRING  the command to analyse
--cwd DIR         directory the command runs in (default: current directory)
--unparsed        the caller could not parse its own input: treat the command as only partly parsed
Stdout: first line `ask`, `deny` or `allow`; the following lines are the reason. Nothing = no objection.
Exit: 0 none or allow, 1 deny, 3 ask, 2 usage
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/git-approval-guard.sh reads hook JSON on stdin).
Known limit: a script, Makefile target, or package script that runs git inside (./push.sh, make push,
npm run release) cannot be analysed and passes unless its command line names commit or push.
Backstop for shared/commit-and-ship.md and merge-policy, not a substitute for them.
EOF2
}

command_text=""
cwd="$PWD"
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

shopt -s nocasematch
case " $command_text" in
  *git*|*commit*|*push*|*merge*|*cherry*|*revert*|*rebase*|*send-pack*|*update-ref*|*hookspath*|*SKIP*|*HUSKY*|*[[:space:]\;\&\|\(\`/\"\'\{]gh[[:space:]]*|*glab*|*" am "*) ;;
  *) exit 0 ;;
esac
shopt -u nocasematch

verdict_rc=0
emit() {
  printf '%s\n%s\n' "$1" "$2"
  case "$1" in deny) verdict_rc=1 ;; ask) verdict_rc=3 ;; esac
}

ASK_TAIL="Merge is the approval gate (merge-policy risk tier). Default branch only via merge. Show the PR URL and check status, then wait."

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
scan=""
for candidate in \
  "$here/../clean-code/git-scan.sh" \
  "$here/../../scripts/clean-code/git-scan.sh" \
  "$here/../../repo/setup-repo/assets/scripts/git-scan.sh"
do
  [ -x "$candidate" ] && { scan="$candidate"; break; }
done

scan_flags=(--cwd "$cwd")
[ "$unparsed" -eq 1 ] && scan_flags+=(--unparsed)
tags=""
if [ -z "$scan" ] || ! tags="$("$scan" "${scan_flags[@]}" "$command_text" 2>/dev/null)"; then
  case "$command_text" in
    *git*commit*|*git*push*|*git*merge*|*gh*pr*merge*|*glab*mr*merge*)
      emit ask "Approval gate: could not parse this git command; treated as opaque. $ASK_TAIL"
      exit 3 ;;
    *) exit 0 ;;
  esac
fi

NL=$'\n'
tags="$NL$tags$NL"
has() { [[ "$tags" == *"$NL$1$NL"* ]]; }
has_any() { local t; for t in "$@"; do has "$t" && return 0; done; return 1; }

gate_names() {
  local gates=""
  has_any commit commit-like && gates="commit"
  has_any push push-like && gates="${gates:+$gates and }push"
  printf '%s' "$gates"
}

low_risk_repo() {
  local top
  top="$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null)" || return 1
  grep -Eq '^[[:space:]]*risk:[[:space:]]*(low|none)[[:space:]]*$' "$top/.mr-size" 2>/dev/null
}
targets_elsewhere() { [[ "$command_text" =~ (-C[[:space:]]|--git-dir|--work-tree|(^|[^a-z])cd[[:space:]]) ]]; }
opaque() { has_any ask-unknown-git ask-dynamic ask-interpreter unparsed; }

default_branch_names() {
  local names="main|master" head
  head="$(git -C "$cwd" symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)"
  head="${head#origin/}"
  case "$head" in main|master) ;; *) head="" ;; esac
  [ -n "$head" ] && names="$names|$head"
  printf '%s' "$names"
}

push_after() {
  local flat
  flat="$(printf '%s' "$command_text" | tr '\n;&|' '    ')"
  printf '%s' "${flat#*push}"
}

push_uses_current_branch() {
  local after="$1" tok skip=0
  local -a keep=()
  for tok in $after; do
    if [ "$skip" -eq 1 ]; then skip=0; continue; fi
    case "$tok" in
      --) break ;;
      -o|--push-option|--repo|--receive-pack|--exec|--signed) skip=1; continue ;;
      --*=*|-* ) continue ;;
      *) keep+=("$tok") ;;
    esac
  done
  [ ${#keep[@]} -le 1 ] && return 0
  [ ${#keep[@]} -eq 2 ] && [ "${keep[1]}" = HEAD ]
}

current_is_default_branch() {
  local names="$1" cur
  cur="$(git -C "$cwd" branch --show-current 2>/dev/null || true)"
  [ -z "$cur" ] && return 0
  [[ "$cur" =~ ^(${names})$ ]]
}

default_branch_push() {
  has_any push push-like || return 1
  local after names
  after="$(push_after)"
  names="$(default_branch_names)"
  [[ "$after" =~ (^|[[:space:]])--all([[:space:]]|$) ]] && return 0
  [[ "$after" =~ (^|[[:space:]])--mirror([[:space:]]|=|$) ]] && return 0
  [[ "$after" =~ (^|[[:space:]])origin[[:space:]]+(${names})([[:space:]]|$) ]] && return 0
  [[ "$after" =~ HEAD:(refs/heads/)?(${names})([[:space:]]|$) ]] && return 0
  [[ "$after" =~ (^|[^[:alnum:]_/-])\+?refs/heads/(${names})([[:space:]]|$) ]] && return 0
  [[ "$after" =~ (^|[^[:alnum:]_/-]):(${names})([[:space:]]|$) ]] && return 0
  [[ "$after" =~ ^[[:space:]]+(${names})([[:space:]]|$) ]] && return 0
  if push_uses_current_branch "$after"; then
    current_is_default_branch "$names" && return 0
  fi
  return 1
}

odd_or_wrapped() {
  [[ "$command_text" =~ /GIT[[:space:]]|[[:space:]]GIT[[:space:]]|^GIT[[:space:]] ]] && return 0
  [[ "$command_text" =~ -c[[:space:]]+alias\. ]] && return 0
  [[ "$command_text" =~ core\.pager= ]] && return 0
  [[ "$command_text" =~ bisect[[:space:]]+run ]] && return 0
  [[ "$command_text" =~ difftool[[:space:]].*-x ]] && return 0
  [[ "$command_text" =~ GIT_SEQUENCE_EDITOR= ]] && return 0
  [[ "$command_text" =~ find[[:space:]].*-exec ]] && return 0
  [[ "$command_text" =~ echo[[:space:]]+\$\( ]] && return 0
  [[ "$command_text" =~ echo[[:space:]]+\` ]] && return 0
  return 1
}

ship_ok() {
  has forge-write && return 1
  has push-force && return 1
  has commit-like && return 1
  has push-like && return 1
  opaque && return 1
  odd_or_wrapped && return 1
  default_branch_push && return 1
  has mr-create && return 0
  has commit || has push || return 1
  return 0
}

ask_reasons() {
  local gates="$1" out=""
  has push-force && out="$out Force/delete push: say so explicitly."
  default_branch_push && out="$out Push targets the default branch; default branch only via merge."
  has commit-like && out="$out git merge/cherry-pick/revert/am/rebase -x/commit-tree/update-ref/submodule foreach needs approval."
  has push-like && out="$out git send-pack needs approval."
  odd_or_wrapped && out="$out Odd or wrapped commit/push spelling."
  has forge-write && out="$out Forge write (merge request or pull request merge, or an API write)."
  has ask-unknown-git && out="$out Unknown git subcommand (an alias can hide a commit or push)."
  has ask-dynamic && out="$out The command word is built at runtime and its arguments name commit, push or merge."
  has ask-interpreter && out="$out Text piped into a shell or interpreter, or inline code, names a git commit or push."
  [ -n "$out" ] && has unparsed && out="$out (command only partly parsed)"
  [ -z "$out" ] && [ -n "$gates" ] && opaque && out="Opaque git $gates spelling."
  printf '%s' "${out# }"
}

gates="$(gate_names)"
reasons="$(ask_reasons "$gates")"

if has deny:no-verify; then
  emit deny "Blocked: --no-verify / -n skips the commit and push hooks. Ask the user to run it themselves."
elif has deny:hookspath; then
  emit deny "Blocked: writing core.hooksPath (git -c, git config, GIT_CONFIG_*, --config-env) bypasses the hooks. Ask the user to run it themselves."
elif has deny:skip || { [ -n "$gates" ] && has skip-soft; }; then
  emit deny "Blocked: CLEAN_CODE_SKIP / SKIP / HUSKY=0 bypasses the hooks. Ask the user to run it themselves."
elif has push-force && low_risk_repo; then
  emit deny "Blocked: force/delete push in a low-risk repo. Ask the user to run it themselves."
elif ship_ok && ! targets_elsewhere; then
  emit allow "Commit and feature-branch push per commit-and-ship.md; default branch only via merge."
elif has forge-write && low_risk_repo && ! targets_elsewhere && ! opaque && ! has push-force; then
  emit allow "Low-risk repo (.mr-size risk: low or none): forge merge allowed per commit-and-ship.md."
elif [ -n "$reasons" ] || { [ -n "$gates" ] && { opaque || targets_elsewhere; }; }; then
  [ -z "$reasons" ] && reasons="git $gates outside this repo or opaque."
  emit ask "Approval gate: $reasons $ASK_TAIL"
fi
exit "$verdict_rc"
