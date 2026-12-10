#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
plan_check="$(cd "$here/../../../plan/write-plan/scripts" && pwd)/write-plan_check-criteria.sh"

main() {
  case "${1:-}" in -h|--help) usage; exit 0 ;; esac
  [ $# -eq 2 ] || { usage >&2; exit 2; }
  [ -f "$1" ] || { echo "review_check-criteria: no such file: $1" >&2; exit 3; }
  [ -f "$2" ] || { echo "review_check-criteria: no such file: $2" >&2; exit 3; }
  local plan findings report
  plan="$(load_plan "$1")"
  findings="$(findings_json "$2")"
  report="$(report_json "$plan" "$findings")"
  jq -nc --argjson r "$report" '$r'
  [ "$(jq '.blocking' <<<"$report")" -eq 0 ]
}

load_plan() {
  local rc=0 out
  out="$("$plan_check" "$1")" || rc=$?
  case "$rc" in
    0|1) printf '%s\n' "$out" ;;
    *) exit "$rc" ;;
  esac
}

usage() {
  cat <<'USAGE'
Usage: review_check-criteria.sh PLAN.md FINDINGS.md [-h|--help]
Each Criteria Id in the plan needs a findings row: Id | Result | Evidence.
Result is met or unmet. Evidence contains path:line or a quote. unmet, missing Id, or missing evidence is blocking.
Plan with no list (count 0 or skip) → {blocking:0, missing:[], unmet:[]}.
Stdout: {ids, checked, missing, unmet, blocking, violations:[{rule,detail}]}
Exit: 0 none blocking, 1 blocking, 2 usage, 3 file missing
USAGE
}

report_json() {
  jq -n --argjson plan "$1" --argjson findings "$2" '
    def evidence_ok:
      test("[[:alnum:]_./-]+[:][0-9]+")
      or test("[\"][^\"]{8,}[\"]");
    ($plan.ids) as $ids
    | if ($ids | length) == 0 then
        {
          ids: $ids, checked: [], missing: [], unmet: [],
          blocking: ($plan.violations | length),
          violations: $plan.violations
        }
      else
        ($findings.rows | map({key:.id, value:.}) | from_entries) as $by
        | ($ids | map(select($by[.] == null))) as $missing
        | ($ids | map(select($by[.] != null and ($by[.].result | ascii_downcase) == "unmet"))) as $unmet
        | ($ids | map(select(
            $by[.] != null
            and ($by[.].result | ascii_downcase) != "unmet"
            and ($by[.].result | ascii_downcase) != "met"
          )) | map({rule:"bad-result", detail:.})) as $bad_result
        | ($ids | map(select(
            $by[.] != null
            and ($by[.].evidence | evidence_ok | not)
          )) | map({rule:"no-evidence", detail:.})) as $no_ev
        | ($missing | map({rule:"missing", detail:.})) as $miss_v
        | ($unmet | map({rule:"unmet", detail:.})) as $unmet_v
        | ($miss_v + $unmet_v + $bad_result + $no_ev) as $violations
        | {
            ids: $ids,
            checked: ($findings.rows | map(.id)),
            missing: $missing,
            unmet: $unmet,
            blocking: ($violations | length),
            violations: $violations
          }
      end
  '
}

findings_json() {
  jq -n --argjson rows "$(finding_rows "$1")" '{rows:$rows}'
}

finding_rows() {
  findings_body "$1" | jq -Rs '
    split("\n")
    | map(select(length > 0))
    | map(split("|") | map(gsub("^ +| +$"; "")) | .[1:-1])
    | map(select(length >= 3) | {id: .[0], result: .[1], evidence: .[2]})
  '
}

findings_body() {
  findings_section "$1" | awk '
    /^\|/ {
      if (!inside && tolower($0) ~ /^\| *id *\|/) { inside = 1; next }
      if (inside && $0 !~ /[A-Za-z0-9]/) next
      if (inside) print
      next
    }
    inside { exit }
  '
}

findings_section() {
  awk -v h="## Criteria" '$0==h{f=1;next} /^## /{f=0} f' "$1"
}

main "$@"
