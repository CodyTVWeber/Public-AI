#!/usr/bin/env bash
set -euo pipefail

EXIT_NO_PATH=3

tracker=""
board=""
project=""
owner=""

main() {
  local dir="."
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --tracker) tracker="${2:-}"; shift 2 ;;
      --board) board="${2:-}"; shift 2 ;;
      --project) project="${2:-}"; shift 2 ;;
      --owner) owner="${2:-}"; shift 2 ;;
      --dir) dir="${2:-}"; shift 2 ;;
      *) usage >&2; exit 2 ;;
    esac
  done
  [ -n "$tracker" ] || tracker="$("$(dirname "$0")/detect-tracker.sh" --dir "$dir" | jq -r .tracker)"
  cd "$dir"
  read_board
}

read_board() {
  case "$tracker" in
    gitlab) read_gitlab "$board" ;;
    github) [[ -n "$project" && -n "$owner" ]] || { usage >&2; exit 2; }; read_github "$project" "$owner" ;;
    jira|linear|none) echo "board-read: no CLI path for $tracker; read the board through the host's MCP into the shape in --help" >&2; exit "$EXIT_NO_PATH" ;;
    *) usage >&2; exit 2 ;;
  esac
}

read_gitlab() {
  local boards lists columns="[]" name limit cards
  boards="$(glab api "projects/:id/boards")" || exit "$EXIT_NO_PATH"
  lists="$(jq -c --arg b "$1" '(if $b == "" then .[0] else (.[] | select((.id | tostring) == $b)) end) // {lists: []}
    | .lists | sort_by(.position)[] | {name: .label.name, limit: (if (.max_issue_count // 0) > 0 then .max_issue_count else null end)}' <<<"$boards")"
  while IFS= read -r list; do
    [ -n "$list" ] || continue
    name="$(jq -r .name <<<"$list")"
    limit="$(jq .limit <<<"$list")"
    cards="$(glab api "projects/:id/issues?state=opened&order_by=relative_position&sort=asc&labels=$(jq -rn --arg n "$name" '$n | @uri')" \
      | jq -c '[.[] | {key: ("#" + (.iid | tostring)), title}]')" || exit "$EXIT_NO_PATH"
    columns="$(jq -c --arg n "$name" --argjson l "$limit" --argjson c "$cards" '. + [{name: $n, limit: $l, cards: $c}]' <<<"$columns")"
  done <<<"$lists"
  jq -n --argjson c "$columns" '{tracker: "gitlab", columns: $c}'
}

read_github() {
  local items
  items="$(gh project item-list "$1" --owner "$2" --format json)" || exit "$EXIT_NO_PATH"
  jq '{tracker: "github", columns: (.items | reduce .[] as $i ([]; ($i.status // "No status") as $s
      | (map(.name) | index($s)) as $at
      | ({key: ("#" + ($i.content.number | tostring)), title: $i.content.title}) as $card
      | if $at == null then . + [{name: $s, limit: null, cards: [$card]}] else .[$at].cards += [$card] end))}' <<<"$items"
}

usage() {
  cat <<'USAGE'
Usage: board-read.sh [--tracker T] [--board ID] [--project N --owner O] [--dir REPO]   (-h|--help)
Reads the team board into the normalized shape board-wip.sh takes:
  {tracker, columns: [{name, limit: N|null, cards: [{key, title}]}]}   (cards top first)
  --tracker    jira | gitlab | github | linear | none (default: detect-tracker.sh)
  gitlab       glab api: board lists (label name, max_issue_count; 0 = no limit), open issues per label
               --board ID picks a board (default: the first)
  github       gh project item-list --project N --owner O; columns are Status values;
               gh exposes no column limit, so limit is null (board-wip asks)
  jira, linear no CLI path: read the board through the host's MCP (Jira board configuration
               column max, Linear workflow states) and write the shape above yourself
Exit: 0 ok, 2 usage, 3 tracker has no CLI path here (jira, linear, none) or the CLI failed
USAGE
}

main "$@"
