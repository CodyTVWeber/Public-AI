#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
defaults="$(cd "$here/../../../chains/plan-implement-review/scripts" && pwd)/plan-implement-review_defaults.sh"
SKIP="No criteria list: table skipped."

main() {
  case "${1:-}" in -h|--help) usage; exit 0 ;; esac
  [ $# -eq 1 ] || { usage >&2; exit 2; }
  [ -f "$1" ] || { echo "write-plan_check-criteria: no such file: $1" >&2; exit 3; }
  local payload report
  payload="$(input_json "$1")"
  report="$(report_json "$payload")"
  jq -nc --argjson r "$report" '$r'
  [ "$(jq '.violations | length' <<<"$report")" -eq 0 ]
}

usage() {
  cat <<'USAGE'
Usage: write-plan_check-criteria.sh PLAN.md [-h|--help]
Validates the Criteria table (Id, Criterion, Change) that maps an incoming list to the plan.
Skip line (exact): No criteria list: table skipped.
Violations:
  missing-heading     AC-n items and no Criteria section or skip line
  no-table            heading with no table
  bad-header          first row is not Id | Criterion | Change (or Planned change)
  empty-cell          Id, Criterion, or Change blank
  placeholder         TBD, TODO, ?, xx, fill-in
  uncovered-criterion an AC-n in the file is missing from Id
  duplicate-id        the same Id appears twice
Stdout: {count,large,max_rounds,ids,violations:[{rule,detail}]}
Exit: 0 clean, 1 violations, 2 usage, 3 file missing
USAGE
}

report_json() {
  local ids count max_rounds large
  ids="$(jq -c '[.rows[].id]' <<<"$1")"
  count="$(jq 'length' <<<"$ids")"
  max_rounds="$("$defaults" --max-rounds --count "$count")"
  large="$("$defaults" --count "$count" | jq -c .large)"
  jq -n \
    --argjson payload "$1" \
    --argjson ids "$ids" \
    --argjson count "$count" \
    --argjson max_rounds "$max_rounds" \
    --argjson large "$large" \
    --argjson violations "$(violations_json "$1")" \
    '{count:$count, large:$large, max_rounds:$max_rounds, ids:$ids, skip:$payload.skip, violations:$violations}'
}

violations_json() {
  jq -c '
    def emptyish: . == "" or test("^(TBD|TODO|\\?|xx|fill-?in)$"; "i");
    def header_ok:
      (.[0] | ascii_downcase) == "id"
      and (.[1] | ascii_downcase) == "criterion"
      and ((.[2] | ascii_downcase) == "change" or (.[2] | ascii_downcase) == "planned change");
    def cell_rule:
      if . == "" then "empty-cell"
      elif emptyish then "placeholder"
      else empty end;
    . as $in
    | if $in.skip then []
      elif ($in.has_heading | not) then
        if ($in.acs | length) > 0 then [{rule:"missing-heading", detail:"AC items with no Criteria section"}]
        else [] end
      elif ($in.header | length) == 0 then [{rule:"no-table", detail:"Criteria heading with no table"}]
      elif ($in.header | header_ok | not) then [{rule:"bad-header", detail:($in.header | join("|"))}]
      else
        ($in.rows | map(.id as $id | .[] | select(emptyish) | {rule:(. | cell_rule), detail:$id}))
        + ($in.acs - ($in.rows | map(.id)) | map({rule:"uncovered-criterion", detail:.}))
        + ($in.rows | map(.id) | group_by(.) | map(select(length > 1) | {rule:"duplicate-id", detail:.[0]}))
      end
  ' <<<"$1"
}

input_json() {
  local skip=false heading=false acs
  acs="$(acs_json "$1")"
  has_heading "$1" && heading=true
  skipped "$1" && [ "$(jq 'length' <<<"$acs")" -eq 0 ] && skip=true
  jq -n \
    --argjson skip "$skip" \
    --argjson has_heading "$heading" \
    --argjson header "$(header_json "$1")" \
    --argjson rows "$(rows_json "$1")" \
    --argjson acs "$acs" \
    '{skip:$skip, has_heading:$has_heading, header:$header, rows:$rows, acs:$acs}'
}

rows_json() {
  table_body "$1" | jq -Rs '
    split("\n")
    | map(select(length > 0))
    | map(split("|") | map(gsub("^ +| +$"; "")) | .[1:-1])
    | map(select(length >= 3) | {id: .[0], criterion: .[1], change: .[2]})
  '
}

header_json() {
  header_line "$1" | jq -Rs '
    split("\n") | map(select(length > 0)) | first // ""
    | if . == "" then []
      else split("|") | map(gsub("^ +| +$"; "")) | .[1:-1] end
  '
}

table_body() {
  section "$1" | awk '
    /^\|/ {
      if (!inside) { inside = 1; next }
      if (inside && $0 !~ /[A-Za-z0-9]/) next
      if (inside) print
      next
    }
    inside { exit }
  '
}

header_line() {
  section "$1" | awk '
    /^\|/ { print; exit }
  '
}

acs_json() {
  { grep -oE '\- AC-?[0-9]+:' "$1" || true; } \
    | grep -oE 'AC-?[0-9]+' \
    | sed -E 's/^AC([0-9]+)$/AC-\1/' \
    | sort -u \
    | jq -Rn '[inputs]'
}

skipped() { section "$1" | grep -qxF "$SKIP"; }

has_heading() { grep -qxF "## Criteria" "$1"; }

section() {
  awk -v h="## Criteria" '$0==h{f=1;next} /^## /{f=0} f' "$1"
}

main "$@"
