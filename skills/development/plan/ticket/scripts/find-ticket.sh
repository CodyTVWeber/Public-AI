#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: find-ticket.sh [--ticket T] [--branch B] [--dir TOPIC_DIR]   (-h|--help)
Decides whether a ticket already exists. Stdout JSON: {found, ticket, source}
Order (first hit wins)
  arg        --ticket T
  branch     key in branch name: [A-Z]+-[0-9]+ or #N (default: current git branch)
  alignment  a filled `Ticket:` line in TOPIC_DIR/alignment.md (empty, none, {{...}} = unfilled)
Exit: 0 found, 1 not found, 2 usage, 3 TOPIC_DIR missing
USAGE
}

KEY_RE='[A-Z]+-[0-9]+'
ISSUE_RE='#[0-9]+'

emit() { jq -n --argjson found "$1" --arg ticket "$2" --arg source "$3" '{found:$found, ticket:(if $found then $ticket else null end), source:(if $found then $source else null end)}'; }

branch_key() {
  local m
  m="$(grep -oE "$KEY_RE" <<<"$1" | head -n 1 || true)"
  [[ -n "$m" ]] || m="$(grep -oE "$ISSUE_RE" <<<"$1" | head -n 1 || true)"
  printf '%s' "$m"
}

alignment_key() {
  local file="$1/alignment.md" v
  [[ -f "$file" ]] || return 0
  v="$(grep -m1 '^Ticket:' "$file" | sed 's/^Ticket: *//; s/ *$//' || true)"
  case "$v" in ""|none|None|*"{{"*) return 0 ;; esac
  printf '%s' "$v"
}

main() {
  local ticket="" branch="" dir="" have_branch=0 v
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --ticket) ticket="${2:-}"; shift 2 ;;
      --branch) branch="${2:-}"; have_branch=1; shift 2 ;;
      --dir) dir="${2:-}"; shift 2 ;;
      *) usage >&2; exit 2 ;;
    esac
  done
  [[ -z "$dir" || -d "$dir" ]] || { echo "find-ticket: not a directory: $dir" >&2; exit 3; }
  [[ -z "$ticket" ]] || { emit true "$ticket" arg; exit 0; }
  (( have_branch )) || branch="$(git branch --show-current 2>/dev/null || true)"
  v="$(branch_key "$branch")"
  [[ -z "$v" ]] || { emit true "$v" branch; exit 0; }
  [[ -z "$dir" ]] || v="$(alignment_key "$dir")"
  [[ -z "$v" ]] || { emit true "$v" alignment; exit 0; }
  emit false "" ""
  exit 1
}

main "$@"
