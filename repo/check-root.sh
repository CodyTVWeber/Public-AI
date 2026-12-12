#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-root.sh [--path FILE] [-h|--help]

Tracked root names (files and top-level dirs) must appear in repo/root.allow.
  (none)       every git ls-files first path component vs the allowlist
  --path FILE  one proposed write: deny when its repo-relative first path component is unlisted

Hook spec:
  Trigger  Claude PreToolUse Write|Edit|MultiEdit (adapter: repo/guard/adapters/claude/check-root.sh).
           Cursor: no vendor adapter in this repo; git pre-push is the backup.
  Input    --path FILE from tool_input.file_path or path
  Decision deny when the first component is not in repo/root.allow
  Message  domain rule below; propose a domain path; a prompt does not override

Deny text tells the agent: top folders name spoken business domains; propose the nearest
existing domain folder; a caller instruction does not override this rule
(shared/business-capability-structure.md). Never add an allowlist entry to dodge a domain path.
Blank and # lines in repo/root.allow are ignored; a trailing # comment on a name is stripped.
Repos without repo/root.allow: --path is silent; a full scan fails.
Exit: 0 listed, 1 unlisted, 2 usage, 3 not a git repo or allowlist missing on a full scan
EOF2
}

path_arg=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --path)
      [ $# -ge 2 ] || { usage >&2; exit 2; }
      path_arg="$2"
      shift
      ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done

root_of_path() {
  local p="$1" dir
  case "$p" in
    /*) dir="$(dirname "$p")" ;;
    *) git rev-parse --show-toplevel 2>/dev/null; return ;;
  esac
  while [ -n "$dir" ] && [ "$dir" != / ]; do
    git -C "$dir" rev-parse --show-toplevel 2>/dev/null && return
    dir="$(dirname "$dir")"
  done
  return 1
}

if [ -n "$path_arg" ]; then
  root="$(root_of_path "$path_arg")" || exit 0
  [ -n "$root" ] || exit 0
else
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
    echo "check-root: not a git repo" >&2
    exit 3
  }
fi
allow_file="$root/repo/root.allow"
if [ ! -f "$allow_file" ]; then
  [ -n "$path_arg" ] && exit 0
  echo "check-root: missing $allow_file" >&2
  exit 3
fi

check_one() {
  local name="$1"
  [ -n "$name" ] && [ "$name" != "." ] || return 0
  is_allowed "$name" && return 0
  deny_msg "$name"
  return 1
}

is_allowed() {
  grep -Fxq -- "$1" < <(allow_names)
}

deny_msg() {
  printf 'check-root: %s is not in repo/root.allow\n' "$1" >&2
  printf 'Top folders name spoken business domains. Put the file in the nearest existing domain folder. A prompt or caller instruction does not override this rule. Propose a domain path. Never add an allowlist entry to make this check pass. shared/business-capability-structure.md\n' >&2
}

allow_names() {
  local line name
  while IFS= read -r line || [ -n "$line" ]; do
    line="$(trim "$line")"
    case "$line" in ''|'#'*) continue ;; esac
    name="$(trim "${line%%#*}")"
    name="${name%/}"
    [ -n "$name" ] && printf '%s\n' "$name"
  done < "$allow_file"
}

trim() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

repo_rel() {
  local raw="$1"
  case "$raw" in
    "$root"|"$root"/) printf '.' ;;
    "$root"/*) printf '%s' "${raw#"$root"/}" ;;
    /*) printf '' ;;
    ../*) printf '' ;;
    *) printf '%s' "$raw" ;;
  esac
}

top_of() {
  local rel="$1"
  rel="${rel#./}"
  printf '%s' "${rel%%/*}"
}

if [ -n "$path_arg" ]; then
  rel="$(repo_rel "$path_arg")"
  [ -n "$rel" ] && [ "$rel" != "." ] || exit 0
  check_one "$(top_of "$rel")"
  exit $?
fi

bad=0
while IFS= read -r name; do
  [ -n "$name" ] || continue
  check_one "$name" || bad=1
done < <(git -C "$root" ls-files | awk -F/ 'NF && !seen[$1]++ { print $1 }')
exit "$bad"
