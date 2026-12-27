#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
defaults="$(cd "$here/../../../chains/plan-implement-review/scripts" && pwd)/plan-implement-review_defaults.sh"
. "$defaults"

main() {
  case "${1:-}" in -h|--help) usage; exit 0 ;; esac
  [ $# -eq 1 ] || { usage >&2; exit 2; }
  [ -f "$1" ] || { echo "write-plan_check-criteria: no such file: $1" >&2; exit 3; }
  local payload report
  payload="$(input_json "$1")"
  report="$(report_json "$payload")"
  printf '%s\n' "$report"
  [ "$(jq '.violations | length' <<<"$report")" -eq 0 ]
}

usage() {
  cat <<'USAGE'
Usage: write-plan_check-criteria.sh PLAN.md [-h|--help]
Validates Sources (Type, Location) and Criteria (Id, Criterion, Change, Source).
Skip line (exact): No criteria list: table skipped.
Required source types: spec, rfp, message, reply, approval (`none` when absent).
Violations: missing-heading, no-table, bad-header, empty-cell, unmapped, no-source,
  placeholder, missing-source-type, missing-source-file, uncovered-criterion, duplicate-id
Stdout: {count,large,max_rounds,ids,violations:[{rule,detail}]}
Exit: 0 clean, 1 violations, 2 usage, 3 file missing
USAGE
}

report_json() {
  local ids count max_rounds large
  ids="$(jq -c '[.rows[].id]' <<<"$1")"
  count="$(jq 'length' <<<"$ids")"
  max_rounds="$(print_max "$count")"
  large=false
  is_large "$count" && large=true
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
  jq -c -f "$here/write-plan_check-criteria.jq" <<<"$1"
}

input_json() {
  local heading=false scan
  has_heading "$1" && heading=true
  scan="$(scan_payload "$1")"
  jq -n \
    --argjson scan "$scan" \
    --argjson has_heading "$heading" \
    --argjson header "$(header_json "$1")" \
    --argjson rows "$(rows_json "$1")" \
    --argjson required "$SOURCE_TYPES_JSON" \
    '{skip:$scan.skip, has_heading:$has_heading, header:$header, rows:$rows,
      acs:$scan.acs, sources:$scan.sources, required:$required}'
}

scan_payload() {
  local acs sources
  if skipped "$1"; then
    acs="$(file_ids_json "$1")"
    [ "$(jq 'length' <<<"$acs")" -ne 0 ] || { echo '{"skip":true,"acs":[],"sources":[]}'; return; }
  fi
  sources="$(sources_json "$1")"
  acs="$(all_ids_json "$1" "$sources")"
  jq -n --argjson acs "$acs" --argjson sources "$sources" '{skip:false, acs:$acs, sources:$sources}'
}

all_ids_json() {
  local plan="$1" sources="$2" dir
  dir="$(plan_dir "$plan")"
  {
    ids_from_file "$plan"
    jq -r '.[].location' <<<"$sources" | while IFS= read -r loc; do
      ids_from_loc "$dir" "$loc"
    done
  } | sort -u | jq -Rn '[inputs]'
}

sources_json() {
  local plan="$1" dir raw
  dir="$(plan_dir "$plan")"
  raw="$(body_named "$plan" "type" | pipe_source_rows)"
  stamp_found "$dir" "$raw"
}

stamp_found() {
  local dir="$1" raw="$2" loc found map=""
  while IFS= read -r loc; do
    [ -n "$loc" ] || continue
    found=false
    loc_exists "$dir" "$loc" && found=true
    map="${map}${loc}"$'\t'"$found"$'\n'
  done < <(jq -r '.[].location // empty' <<<"$raw")
  jq -c --arg map "$map" '
    ($map | split("\n") | map(select(length > 0) | split("\t"))
      | map({key:.[0], value:(.[1] == "true")}) | from_entries) as $found
    | map(. + {found: ($found[.location] // false)})
  ' <<<"$raw"
}

pipe_source_rows() {
  jq -Rs '
    split("\n")
    | map(select(length > 0))
    | map(split("|") | map(gsub("^ +| +$"; "")) | .[1:-1])
    | map(select(length >= 2) | {type:(.[0]|ascii_downcase), location:.[1]})
  '
}

rows_json() {
  body_named "$1" "id" | jq -Rs '
    split("\n")
    | map(select(length > 0))
    | map(split("|") | map(gsub("^ +| +$"; "")) | .[1:-1])
    | map(select(length >= 3) | {id:.[0], criterion:.[1], change:.[2], source:(.[3]//"")})
  '
}

header_json() {
  header_named "$1" "id" | jq -Rs '
    split("\n") | map(select(length > 0)) | first // ""
    | if . == "" then []
      else split("|") | map(gsub("^ +| +$"; "")) | .[1:-1] end
  '
}

header_named() { table_named "$1" "$2" | awk 'NR==1'; }

body_named() {
  table_named "$1" "$2" | awk 'NR==1{next} $0 !~ /[A-Za-z0-9]/{next} {print}'
}

table_named() {
  section "$1" | awk -v want="$2" '
    function firstcell(line,   a) {
      split(line, a, "|")
      gsub(/^ +| +$/, "", a[2])
      return tolower(a[2])
    }
    /^\|/ {
      cell = firstcell($0)
      if (!inside) {
        if (cell == want) { inside = 1; print }
        next
      }
      if ((cell == "id" || cell == "type") && cell != want) exit
      print
      next
    }
    inside { exit }
  '
}

file_ids_json() { ids_from_file "$1" | sort -u | jq -Rn '[inputs]'; }

ids_from_loc() {
  local dir="$1" loc="$2"
  is_none "$loc" && return 0
  if [ -f "$loc" ]; then ids_from_file "$loc"
  elif [ -f "$dir/$loc" ]; then ids_from_file "$dir/$loc"
  fi
}

ids_from_file() {
  { grep -oE '\- (AC|C)-?[0-9]+:' "$1" || true; } \
    | grep -oE '(AC|C)-?[0-9]+' \
    | sed -E 's/^(AC|C)([0-9]+)$/\1-\2/'
}

loc_exists() {
  local dir="$1" loc="$2"
  is_none "$loc" && return 0
  [ -f "$loc" ] || [ -f "$dir/$loc" ]
}

is_none() { [ "$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')" = "$NONE" ]; }

plan_dir() { cd "$(dirname "$1")" && pwd; }

skipped() { section "$1" | grep -qxF "$SKIP"; }

has_heading() { grep -qxF "## Criteria" "$1"; }

section() {
  awk -v h="## Criteria" '$0==h{f=1;next} /^## /{f=0} f' "$1"
}

SKIP="No criteria list: table skipped."
NONE="none"
SOURCE_TYPES_JSON='["spec","rfp","message","reply","approval"]'

main "$@"
