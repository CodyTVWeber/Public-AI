#!/usr/bin/env bash
set -euo pipefail

DEFAULT_WIP="In progress"
DEFAULT_READY="Ready"
EXIT_AT_LIMIT=1
EXIT_ASK=3
wip="$DEFAULT_WIP"
ready="$DEFAULT_READY"
asked=""

main() {
  local file="" board
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --wip) wip="${2:-}"; shift 2 ;;
      --ready) ready="${2:-}"; shift 2 ;;
      --limit) asked="${2:-}"; shift 2 ;;
      -*) usage >&2; exit 2 ;;
      *) file="$1"; shift ;;
    esac
  done
  [[ -z "$asked" || "$asked" =~ ^[0-9]+$ ]] || { usage >&2; exit 2; }
  board="$(cat "${file:-/dev/stdin}")"
  jq -e '.columns | type == "array"' <<<"$board" >/dev/null 2>&1 || { echo "board-wip: not a normalized board" >&2; exit 2; }
  jq -e --arg w "$wip" 'any(.columns[]; (.name | ascii_downcase) == ($w | ascii_downcase))' <<<"$board" >/dev/null \
    || { echo "board-wip: no column '$wip'" >&2; exit 2; }
  verdict "$board"
}

verdict() {
  local out
  out="$(jq --arg w "$wip" --arg r "$ready" --arg asked "$asked" '
    def col($n): [.columns[] | select((.name | ascii_downcase) == ($n | ascii_downcase))][0];
    col($w) as $c
    | (if $c.limit != null then {limit: $c.limit, source: "board"}
       elif $asked != "" then {limit: ($asked | tonumber), source: "asked"}
       else {limit: null, source: "none"} end) as $l
    | ($c.cards | length) as $n
    | ($l.limit != null and $n >= $l.limit) as $full
    | {tracker, wip_column: $c.name, limit: $l.limit, source: $l.source, in_progress: $n, at_limit: $full,
       next: (if $full or $l.limit == null then null else ((col($r).cards // [])[0] // null) end)}' <<<"$1")"
  printf '%s\n' "$out"
  [ "$(jq -r .source <<<"$out")" != none ] || { echo "board-wip: no limit on '$wip'; ask the human, rerun with --limit N" >&2; exit "$EXIT_ASK"; }
  [ "$(jq -r .at_limit <<<"$out")" = false ] || exit "$EXIT_AT_LIMIT"
}

usage() {
  cat <<'USAGE'
Usage: board-wip.sh [BOARD.json] [--wip NAME] [--ready NAME] [--limit N]   (-h|--help)
WIP check before a pull. Reads a normalized board (file, else stdin), from board-read.sh
or written by the agent from the tracker's MCP:
  {tracker, columns: [{name, limit: N|null, cards: [{key, title}]}]}   (cards top first)
  --wip NAME     column the limit applies to (default "In progress"; match ignores case)
  --ready NAME   column to pull from (default "Ready")
  --limit N      the human's answer when the board has no limit; reuse it for the session
Stdout JSON: {tracker, wip_column, limit, source: board|asked, in_progress, at_limit, next}
  next  top card of the ready column, null at the limit or when the column is empty
Exit: 0 pull allowed, 1 at the limit, 2 usage or bad board,
      3 no limit on the board and no --limit (ask the human, then rerun with --limit)
USAGE
}

main "$@"
