#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF2'
Usage: git-approval-guard.sh --command STRING [--cwd DIR] [--unparsed] [-h|--help]

Agent-neutral core. Takes the shell command an agent is about to run; prints a verdict.
  git commit / git push, any spelling (-C dir, --no-pager, env X=1, sh -c "...", chained, aliases)
  merge, cherry-pick, revert, am, rebase -x, commit-tree, update-ref, submodule foreach -> commit gate
  send-pack -> push gate
      -> ask, naming the gate (commit or push)
  gh pr merge|create, glab mr merge|create, gh/glab api writes (-X POST|PUT|PATCH|DELETE, -f/-F/--input)
  an unknown git subcommand (possible alias), a command word built at runtime that names
  commit/push/merge, text piped into a shell, inline code in python/perl/ruby/node/awk, xargs
      -> ask
  --no-verify (also --no-v... abbreviations) on commit, push, merge, cherry-pick, revert, am, pull,
  rebase; -n on commit or am; any core.hooksPath write (git -c, git config, GIT_CONFIG_KEY_n,
  GIT_CONFIG_PARAMETERS, --config-env); CLEAN_CODE_SKIP=<non-0>, SKIP=..., HUSKY=0 on a gated command
      -> deny
  low-risk repo (top-level .mr-size has `risk: low` or `risk: none`, in --cwd or the current directory) and the
  command stays in it (no -C, --git-dir, --work-tree, cd) and parses cleanly -> commit, push, merge,
  forge writes -> allow; force/delete push there -> deny
  anything else -> no output
--command STRING  the command to analyse
--cwd DIR         directory the command runs in (default: current directory)
--unparsed        the caller could not parse its own input: treat the command as only partly parsed
Stdout: first line `ask`, `deny` or `allow`; the following lines are the reason. Nothing = no objection.
Exit: 0 none or allow, 1 deny, 3 ask, 2 usage
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/git-approval-guard.sh reads hook JSON on stdin).
Known limit: a script, Makefile target, or package script that runs git inside (./push.sh, make push,
npm run release) cannot be analysed and passes unless its command line names commit or push.
Backstop for the AGENTS.md approval gate, not a substitute for it.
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

ASK_TAIL="Show git status and git diff --staged first, then wait for explicit approval. Approving a commit is not approving a push."

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
scan=""
for candidate in "$here/../clean-code/git-scan.sh" "$here/../../skills/repo/setup-repo/assets/scripts/git-scan.sh"; do
  [ -x "$candidate" ] && { scan="$candidate"; break; }
done

scan_flags=(--cwd "$cwd")
[ "$unparsed" -eq 1 ] && scan_flags+=(--unparsed)
tags=""
if [ -z "$scan" ] || ! tags="$("$scan" "${scan_flags[@]}" "$command_text" 2>/dev/null)"; then
  case "$command_text" in
    *git*commit*|*git*push*|*git*merge*)
      emit ask "Approval gate: could not parse this git command; treated as commit/push. $ASK_TAIL"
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

ask_reasons() {
  local gates="$1" out=""
  [ -n "$gates" ] && out="git $gates. AGENTS.md requires separate approval for each."
  has push-force && out="$out Force/delete push: say so explicitly."
  has_any mr-create forge-write && out="$out Forge write (merge request or pull request create/merge, or an API write)."
  has ask-unknown-git && out="$out Unknown git subcommand (an alias can hide a commit or push)."
  has ask-dynamic && out="$out The command word is built at runtime and its arguments name commit, push or merge."
  has ask-interpreter && out="$out Text piped into a shell or interpreter, or inline code, names a git commit or push."
  [ -n "$out" ] && has unparsed && out="$out (command only partly parsed)"
  printf '%s' "${out# }"
}

low_risk_repo() {
  local top
  top="$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null)" || return 1
  grep -Eq '^[[:space:]]*risk:[[:space:]]*(low|none)[[:space:]]*$' "$top/.mr-size" 2>/dev/null
}
targets_elsewhere() { [[ "$command_text" =~ (-C[[:space:]]|--git-dir|--work-tree|(^|[^a-z])cd[[:space:]]) ]]; }
opaque() { has_any ask-unknown-git ask-dynamic ask-interpreter unparsed; }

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
elif [ -n "$reasons" ] && low_risk_repo && ! targets_elsewhere && ! opaque; then
  emit allow "Low-risk repo (.mr-size risk: low or none): commit, push and merge allowed per rules/commit-and-ship.md."
elif [ -n "$reasons" ]; then
  emit ask "Approval gate: $reasons $ASK_TAIL"
fi
exit "$verdict_rc"
