#!/usr/bin/env bash
set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/../../shared/scripts/doc-flags.sh"

usage() {
  cat <<'USAGE'
Usage: check-triage.sh <triage.md>   (-h|--help)
Validates an intake triage doc. Stdout JSON: {file, ok, cards, errors[]}
Card row: | C-n | Title | Class | Duplicate of | Impact | Urgency | Effort | Rank |
Checks
  placeholder     no {{...}} fill-in left
  source          Source: line filled
  cards           at least one C-n row, ids unique
  class           bug | feature | chore | security | debt
  level           Impact and Urgency high | medium | low; Effort s | m | l
  rank            new cards ranked 1..n, no gaps or repeats; a duplicate card has rank -
  confirmed       Confirmed by: names someone (not none)
Exit: 0 clean, 1 errors, 2 usage or missing file
USAGE
}

check_doc() {
  flag_fill_in
  [ -n "$(md_line "$file" Source)" ] || errors+=("source: Source: is empty")
  [ "$(rows | grep -c . || true)" -ge 1 ] || errors+=("cards: no C-n row")
  local dupes
  dupes="$(rows | md_cell 2 | sort | uniq -d | tr '\n' ' ')"
  [ -z "$dupes" ] || errors+=("cards: repeated id $dupes")
  flag_unconfirmed
}

check_cards() {
  local row id
  while IFS= read -r row; do
    id="$(md_cell 2 <<<"$row")"
    [[ "$(md_cell 4 <<<"$row")" =~ ^(bug|feature|chore|security|debt)$ ]] || errors+=("class: $id class is not bug, feature, chore, security, or debt")
    [[ "$(md_cell 6 <<<"$row")" =~ ^(high|medium|low)$ && "$(md_cell 7 <<<"$row")" =~ ^(high|medium|low)$ ]] || errors+=("level: $id impact and urgency are high, medium, or low")
    [[ "$(md_cell 8 <<<"$row")" =~ ^(s|m|l)$ ]] || errors+=("level: $id effort is s, m, or l")
    check_dup_rank "$id" "$row"
  done < <(rows)
  check_rank_sequence
}

check_dup_rank() {
  local dup rank
  dup="$(md_cell 5 <<<"$2")"
  rank="$(md_cell 9 <<<"$2")"
  if [ "$dup" != "none" ]; then
    [ "$rank" = "-" ] || errors+=("rank: $1 duplicates $dup; rank is -")
  else
    [[ "$rank" =~ ^[0-9]+$ ]] || errors+=("rank: $1 rank is a number")
  fi
}

check_rank_sequence() {
  local ranks expected
  ranks="$(rows | md_cell 9 | grep -E '^[0-9]+$' | sort -n | tr '\n' ' ' || true)"
  expected="$(seq 1 "$(wc -w <<<"$ranks")" | tr '\n' ' ')"
  [ "$(wc -w <<<"$ranks")" -eq 0 ] || [ "$ranks" = "$expected" ] || errors+=("rank: ranks are not 1..n ($ranks)")
}

rows() { grep -E '^\| C-[0-9]+ ' "$file" || true; }

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") usage >&2; exit 2 ;;
esac
file="$1"
[ -f "$file" ] || { echo "check-triage: no file $file" >&2; exit 2; }

errors=()
check_doc
check_cards

printf '%s\n' "${errors[@]+"${errors[@]}"}" | jq -R . | jq -s --arg f "$file" --argjson n "$(rows | grep -c . || true)" \
  '{file: $f, ok: (map(select(. != "")) | length == 0), cards: $n, errors: map(select(. != ""))}'
[ "${#errors[@]}" -eq 0 ]
