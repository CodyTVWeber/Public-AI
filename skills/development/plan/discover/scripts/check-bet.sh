#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: check-bet.sh <bet.md>   (-h|--help)
Validates a discover bet doc. Stdout JSON: {file, ok, mode, errors[]}
Checks
  placeholder     no {{...}} fill-in left
  heading         Outcome, Opportunities, Solutions, Assumption tests, Bet, Draft cards, Status
  mode            Mode: full | quick-a | quick-b | quick-c
  metric          Metric: line filled
  opportunity     at least one O-n row
  solutions       S-n rows: at least 3 in full mode, at least 1 in quick modes
  test            at least one A-n row, each with a Pass when cell
  bet             Bet: and Kill if: lines filled
  cards           at least one draft card bullet
  confirmed       Confirmed by: names someone (not none)
Exit: 0 clean, 1 errors, 2 usage or missing file
USAGE
}

HEADINGS=("Outcome" "Opportunities" "Solutions" "Assumption tests" "Bet" "Draft cards" "Status")
FULL_MIN_SOLUTIONS=3
PASS_WHEN_COLUMN=6

check_structure() {
  grep -q '{{' "$file" && errors+=("placeholder: fill-in left")
  local heading
  for heading in "${HEADINGS[@]}"; do
    grep -qx "## $heading" "$file" || errors+=("heading: missing ## $heading")
  done
  [ -n "$(line_value Metric)" ] || errors+=("metric: Metric: is empty")
}

check_tree() {
  local need=1 pass
  [ "$mode" = "full" ] && need="$FULL_MIN_SOLUTIONS"
  [ "$(count_rows O)" -ge 1 ] || errors+=("opportunity: no O-n row")
  [ "$(count_rows S)" -ge "$need" ] || errors+=("solutions: need at least $need S-n rows")
  [ "$(count_rows A)" -ge 1 ] || errors+=("test: no A-n row")
  while IFS= read -r row; do
    pass="$(awk -F'|' -v n="$((PASS_WHEN_COLUMN + 1))" '{gsub(/^ +| +$/, "", $n); print $n}' <<<"$row")"
    [ -n "$pass" ] || errors+=("test: $(cut -d'|' -f2 <<<"$row" | tr -d ' ') has no Pass when")
  done < <(rows A)
}

check_bet() {
  [ -n "$(line_value Bet)" ] || errors+=("bet: Bet: is empty")
  [ -n "$(line_value 'Kill if')" ] || errors+=("bet: Kill if: is empty")
  section_lines "Draft cards" | grep -q '^- ' || errors+=("cards: no draft card")
  local who
  who="$(line_value 'Confirmed by')"
  [ -n "$who" ] && [ "$who" != "none" ] || errors+=("confirmed: Confirmed by: names nobody")
}

line_value() { sed -n "s/^$1:[[:space:]]*//p" "$file" | head -n 1; }

section_lines() { awk -v h="## $1" '$0==h{f=1;next} /^## /{f=0} f&&NF' "$file"; }

count_rows() { rows "$1" | grep -c . || true; }

rows() { grep -E "^\| $1-[0-9]+ " "$file" || true; }

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") usage >&2; exit 2 ;;
esac
file="$1"
[ -f "$file" ] || { echo "check-bet: no file $file" >&2; exit 2; }

errors=()
mode="$(line_value Mode)"
case "$mode" in
  full|quick-a|quick-b|quick-c) ;;
  *) errors+=("mode: Mode: must be full, quick-a, quick-b, or quick-c") ;;
esac
check_structure
check_tree
check_bet

printf '%s\n' "${errors[@]+"${errors[@]}"}" | jq -R . | jq -s --arg f "$file" --arg m "$mode" \
  '{file: $f, ok: (map(select(. != "")) | length == 0), mode: $m, errors: map(select(. != ""))}'
[ "${#errors[@]}" -eq 0 ]
