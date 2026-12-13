#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: find-request.sh [--request R] [--branch B] [--dir TOPIC_DIR]   (-h|--help)
Decides whether a request already exists. Stdout JSON: {found, request, source}
Order (first hit wins)
  arg        --request R
  branch     key in branch name: [A-Z]+-[0-9]+ or #N (default: current git branch)
  alignment  a filled `Request:` line in TOPIC_DIR/alignment.md (empty, none, {{...}} = unfilled)
Exit: 0 found, 1 not found, 2 usage, 3 TOPIC_DIR missing
USAGE
}

KEY_RE='[A-Z]+-[0-9]+'
ISSUE_RE='#[0-9]+'

emit() { jq -n --argjson found "$1" --arg request "$2" --arg source "$3" '{found:$found, request:(if $found then $request else null end), source:(if $found then $source else null end)}'; }

branch_key() {
  local m
  m="$(grep -oE "$KEY_RE" <<<"$1" | head -n 1 || true)"
  [[ -n "$m" ]] || m="$(grep -oE "$ISSUE_RE" <<<"$1" | head -n 1 || true)"
  printf '%s' "$m"
}

alignment_key() {
  local file="$1/alignment.md" v
  [[ -f "$file" ]] || return 0
  v="$(grep -m1 '^Request:' "$file" | sed 's/^Request: *//; s/ *$//' || true)"
  case "$v" in ""|none|None|*"{{"*) return 0 ;; esac
  printf '%s' "$v"
}

from_branch() {
  local branch="$1" have_branch="$2" v
  (( have_branch )) || branch="$(git branch --show-current 2>/dev/null || true)"
  v="$(branch_key "$branch")"
  [[ -z "$v" ]] || { emit true "$v" branch; exit 0; }
}

from_alignment() {
  local dir="$1" v
  [[ -z "$dir" ]] || v="$(alignment_key "$dir")"
  [[ -z "$v" ]] || { emit true "$v" alignment; exit 0; }
}

main() {
  local request="" branch="" dir="" have_branch=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --request) request="${2:-}"; shift 2 ;;
      --branch) branch="${2:-}"; have_branch=1; shift 2 ;;
      --dir) dir="${2:-}"; shift 2 ;;
      *) usage >&2; exit 2 ;;
    esac
  done
  [[ -z "$dir" || -d "$dir" ]] || { echo "find-request: not a directory: $dir" >&2; exit 3; }
  [[ -z "$request" ]] || { emit true "$request" arg; exit 0; }
  from_branch "$branch" "$have_branch"
  from_alignment "$dir"
  emit false "" ""
  exit 1
}

main "$@"
