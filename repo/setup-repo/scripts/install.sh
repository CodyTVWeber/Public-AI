#!/usr/bin/env bash
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
PACK_DIR="$(cd "$SKILL_DIR/../.." && pwd -P)"
. "$SKILL_DIR/scripts/lib/setuplib/install_lib.sh"
. "$SKILL_DIR/scripts/lib/setuplib/install_steps.sh"

ASSETS="$SKILL_DIR/assets"
RULES_SOURCE="$PACK_DIR/shared"
[ -d "$RULES_SOURCE" ] || RULES_SOURCE="$PACK_DIR/rules"
SETTINGS_MERGE="$SKILL_DIR/scripts/lib/setuplib/settings_merge.mjs"
DEFAULT_GROUPS="guard,docs-lint,analyzer,stop,post-git"

USAGE='Usage: install.sh <target-repo> [flags]
  --force           overwrite files that already exist (default: skip and report)
  --no-agent-hooks  skip every agent hook
  --agent-hooks L   comma list of hook groups to register (default: guard,docs-lint,analyzer,stop,post-git;
                    also: approval-gate, research-ref)
  --no-post-git     leave post-git-check.sh (PostToolUse on Bash git commands) out of the default groups
  --no-githooks     skip .githooks and core.hooksPath; the target wires scripts/clean-code/* into its own hooks
  --no-rules        skip .ai/rules/*.md for repos that hold the canonical rules themselves
  --no-claude-link  skip the .claude/rules symlink to .ai/rules (Claude Code reads rules there)
  --no-doc          skip the clean-code section in AGENTS.md or CLAUDE.md
  --dry-run         write nothing; report what each step would do
  --copy SRC DEST   copy-only mode: copy SRC to DEST (relative to the target); repeatable. Installs nothing else
  --overwrite DEST  with --copy: overwrite DEST when it differs (without --force); repeatable
Core copier: installs the prebuilt clean-code rules, scripts, the code-quality analyzer
(scripts/clean-code/cleancode/), the git-command scanner (scripts/clean-code/gitscan/) and hooks into a
git repo. Idempotent. Never edits linter configs. bootstrap.sh calls it; run it directly for a bare install.
Stdout: JSON {target, dry_run, files:[{path,status}], settings, git_hooks, claude_link, doc, linters}; text on stderr.
  file status: create, same, differs (kept), overwrite (--force or --overwrite); each file also reports its src
Exit: 0 ok, 2 usage'

die() {
  printf '%s\n' "$2" >&2
  exit "$1"
}

die_usage() {
  [ -z "${1:-}" ] || printf '%s\n' "$1" >&2
  printf '%s\n' "$USAGE" >&2
  exit 2
}

copies=(); overwrites=(); target=""; force=0; githooks=1; rules=1; claude_link=1; doc=1; dry=0; post_git=1; groups="$DEFAULT_GROUPS"

declare -A FLAG_ON=([--force]=force [--dry-run]=dry)
declare -A FLAG_OFF=([--no-githooks]=githooks [--no-rules]=rules [--no-claude-link]=claude_link [--no-doc]=doc [--no-post-git]=post_git)

while [ $# -gt 0 ]; do
  if [[ -v FLAG_ON[$1] ]]; then
    printf -v "${FLAG_ON[$1]}" '%s' 1
  elif [[ -v FLAG_OFF[$1] ]]; then
    printf -v "${FLAG_OFF[$1]}" '%s' 0
  elif [ "$1" = "--no-agent-hooks" ]; then
    groups=""
  elif [ "$1" = "--agent-hooks" ]; then
    shift; [ $# -gt 0 ] || die_usage; groups="$1"
  elif [ "$1" = "--overwrite" ]; then
    shift; [ $# -gt 0 ] || die_usage; overwrites+=("$1")
  elif [ "$1" = "--copy" ]; then
    [ $# -ge 3 ] || die_usage
    case "/$3/" in /../*|*/../*|//*) die_usage "--copy DEST must be relative and stay inside the target: $3" ;; esac
    copies+=("$2" "$3"); shift 2
  elif [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    printf '%s\n' "$USAGE"; exit 0
  elif [[ "$1" == -* ]]; then
    die_usage "unknown flag: $1"
  else
    target="$1"
  fi
  shift
done

[ -n "$target" ] || die_usage
git -C "$target" rev-parse --is-inside-work-tree >/dev/null 2>&1 || die_usage "not a git repo: $target"
target="$(cd "$target" && git rev-parse --show-toplevel)"
[ "$post_git" -eq 1 ] || groups="$(printf '%s' "$groups" | tr ',' '\n' | grep -vx 'post-git' | paste -sd, - || true)"

claude_link_json='{"status":"skipped","note":"copy-only"}'
git_hooks='{"status":"skipped","note":"copy-only"}'; settings='{"status":"skipped","missing":[]}'
doc_json='{"status":"skipped","path":null}'; linters="[]"
if [ "${#copies[@]}" -gt 0 ]; then
  install_copies
else
  install_files
  install_claude_link
  install_githooks
  install_settings
  install_doc
  linters="$(linter_hints)"
fi

jq -nc --arg t "$target" --argjson dry "$dry" --argjson files "$files_json" --argjson s "$settings" \
  --argjson g "$git_hooks" --argjson c "$claude_link_json" --argjson d "$doc_json" --argjson l "$linters" \
  '{target:$t,dry_run:($dry==1),files:$files,settings:$s,git_hooks:$g,claude_link:$c,doc:$d,linters:$l}'

write_stderr_report >&2
