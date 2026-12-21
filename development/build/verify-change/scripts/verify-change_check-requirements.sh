#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
plan_check="$(cd "$here/../../../plan/write-plan/scripts" && pwd)/write-plan_check-criteria.sh"
JQ="$here/verify-change_check-requirements.jq"
BAD_REF='{"ok":false,"file":"","line":0,"line_text":""}'

PENDING=false
RUN=false
PLAN=""

main() {
  parse_args "$@"
  [ -f "$PLAN" ] || { echo "verify-change_check-requirements: no such file: $PLAN" >&2; exit 3; }
  PLAN="$(cd "$(dirname "$PLAN")" && pwd)/$(basename "$PLAN")"
  local report
  report="$(build_report)"
  jq -nc --argjson r "$report" '$r'
  exit_from "$report"
}

parse_args() {
  local arg
  for arg in "$@"; do
    case "$arg" in
      -h|--help) usage; exit 0 ;;
      --pending) PENDING=true ;;
      --run) RUN=true ;;
      -*) usage >&2; exit 2 ;;
      *) [ -z "$PLAN" ] || { usage >&2; exit 2; }; PLAN="$arg" ;;
    esac
  done
  [ -n "$PLAN" ] || { usage >&2; exit 2; }
}

usage() {
  cat <<'USAGE'
Usage: verify-change_check-requirements.sh PLAN.md [--pending] [--run] [-h|--help]
Maps <plan-stem>.requirements.json ids to tests and reports per-id pass/fail.
Skip when the plan has no criteria list and no sidecar.
--pending  empty test refs allowed (plan stage, before tests exist)
--run      run each unique test file; status pass or fail
Stdout: {skip,requirements:[{id,text,status,source,test}],violations:[{rule,detail}]}
Exit: 0 clean, 1 violations or a failed id, 2 usage, 3 plan missing
USAGE
}

exit_from() {
  local n fail
  n="$(jq '.violations | length' <<<"$1")"
  [ "$n" -eq 0 ] || return 1
  fail="$(jq '[.requirements[].status == "fail"] | any' <<<"$1")"
  [ "$fail" = "false" ]
}

plan_json() {
  local rc=0 out
  out="$("$plan_check" "$PLAN")" || rc=$?
  case "$rc" in
    0|1) printf '%s\n' "$out" ;;
    *) exit "$rc" ;;
  esac
}

sidecar_path() { printf '%s.requirements.json' "${PLAN%.md}"; }

build_report() {
  local plan_data path
  plan_data="$(plan_json)"
  path="$(sidecar_path)"
  if [ ! -f "$path" ]; then
    no_sidecar_report "$plan_data"
    return
  fi
  mapped_report "$plan_data" "$(cat "$path")"
}

no_sidecar_report() {
  local count skip
  count="$(jq '.count' <<<"$1")"
  skip="$(jq '.skip' <<<"$1")"
  if [ "$skip" = "true" ] || [ "$count" = "0" ]; then
    echo '{"skip":true,"requirements":[],"violations":[]}'
    return
  fi
  echo '{"skip":false,"requirements":[],"violations":[{"rule":"missing-sidecar","detail":"need <plan-stem>.requirements.json"}]}'
}

mapped_report() {
  local plan_data="$1" raw="$2" reqs runs vjson
  if ! jq -e 'type=="object" and (.requirements|type=="array")' <<<"$raw" >/dev/null 2>&1; then
    echo '{"skip":false,"requirements":[],"violations":[{"rule":"bad-schema","detail":"need {requirements:[]}"}]}'
    return
  fi
  reqs="$(stamp_refs "$raw")"
  vjson="$(jq_prog "$(inn_for violations "$(jq -n --argjson plan "$plan_data" --argjson reqs "$reqs" '{plan:$plan,reqs:$reqs,v:[],runs:{}}')")")"
  runs="{}"
  [ "$RUN" = true ] && runs="$(run_unique "$reqs")"
  jq_prog "$(inn_for report "$(jq -n --argjson plan "$plan_data" --argjson reqs "$reqs" --argjson v "$vjson" --argjson runs "$runs" '{plan:$plan,reqs:$reqs,v:$v,runs:$runs}')")"
}

inn_for() {
  jq -n --arg mode "$1" --argjson extra "$2" --argjson do_run "$RUN" --argjson pending "$PENDING" \
    '{mode:$mode,do_run:$do_run,pending:$pending} + $extra'
}

jq_prog() { jq -n -f "$JQ" --argjson inn "$1"; }

stamp_refs() {
  jq -c '.requirements // [] | map(. + {
    test: (.test // ""), source: (.source // ""), text: (.text // ""), id: (.id // "")
  })' <<<"$1" | stamp_each
}

stamp_each() {
  local item id src test
  jq -c '.[]' | while IFS= read -r item; do
    id="$(jq -r '.id' <<<"$item")"
    src="$(resolve_json "$(jq -r '.source' <<<"$item")")"
    test="$(resolve_json "$(jq -r '.test' <<<"$item")")"
    jq -c --argjson src "$src" --argjson test "$test" --arg id "$id" '
      . + {
        source_ok: $src.ok, source_file: $src.file, source_line: $src.line,
        test_ok: $test.ok, test_file: $test.file, test_line: $test.line,
        id_in_test: (
          if ($test.ok and ($test.file | length) > 0)
          then ($test.line_text | contains($id))
          else false end
        )
      }
    ' <<<"$item"
  done | jq -s '.'
}

resolve_json() {
  local ref="$1" file line path
  if [ -z "$ref" ]; then echo "$BAD_REF"; return; fi
  [[ "$ref" =~ ^(.+):([1-9][0-9]*)$ ]] || { echo "$BAD_REF"; return; }
  file="${BASH_REMATCH[1]}"
  line="${BASH_REMATCH[2]}"
  path="$(locate_file "$file")"
  [ -n "$path" ] || { echo "$BAD_REF"; return; }
  line_json "$path" "$line"
}

locate_file() {
  local file="$1" dir root
  dir="$(dirname "$PLAN")"
  [ -f "$file" ] && { abs_file "$file"; return; }
  [ -f "$dir/$file" ] && { abs_join "$dir" "$file"; return; }
  root="$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null || true)"
  [ -n "$root" ] && [ -f "$root/$file" ] && abs_join "$root" "$file"
}

abs_file() {
  cd "$(dirname "$1")" && abs_join "$(pwd)" "$(basename "$1")"
}

abs_join() { printf '%s/%s\n' "$1" "$2"; }

line_json() {
  local path="$1" line="$2" n text
  n="$(awk 'END{print NR}' "$path")"
  if [ "$line" -gt "$n" ]; then echo "$BAD_REF"; return; fi
  text="$(sed -n "${line}p" "$path")"
  jq -n --arg f "$path" --argjson l "$line" --arg t "$text" \
    '{ok:true,file:$f,line:$l,line_text:$t}'
}

run_unique() {
  local f
  {
    jq -r '[.[] | select(.test_ok) | .test_file] | unique[]' <<<"$1" | while IFS= read -r f; do
      [ -n "$f" ] && run_file "$f"
    done
  } | jq -s 'add // {}'
}

run_file() {
  local f="$1" rc=0
  case "$f" in
    *.mjs) node --test "$f" >/dev/null 2>&1 || rc=$? ;;
    *) bash "$f" >/dev/null 2>&1 || rc=$? ;;
  esac
  if [ "$rc" -eq 0 ]; then jq -n --arg f "$f" '{($f):"pass"}'
  else jq -n --arg f "$f" '{($f):"fail"}'
  fi
}

main "$@"
