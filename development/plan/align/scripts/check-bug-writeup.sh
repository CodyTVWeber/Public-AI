#!/usr/bin/env bash
set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/../../../shared/scripts/md-fields.sh"

HEADINGS=(
  "Issue description"
  "Steps to reproduce"
  "Expected outcome"
  "Actual outcome"
  "Impact of the issue"
  "Root-cause hypotheses"
  "What to monitor"
  "Evidence"
  "Recreate"
)

READY=false
FILE=""

main() {
  parse_args "$@"
  [[ -n "$FILE" && -f "$FILE" ]] || { echo "check-bug-writeup: need a file" >&2; usage >&2; exit 2; }
  FILE="$(cd "$(dirname "$FILE")" && pwd)/$(basename "$FILE")"
  local out
  out="$(
    check_headings
    check_recreate
    check_gaps
    check_ready_sections
    check_evidence
    check_fix
  )"
  emit "$out"
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --ready) READY=true; shift ;;
      -*) echo "check-bug-writeup: unknown option $1" >&2; usage >&2; exit 2 ;;
      *) [[ -z "$FILE" ]] || { usage >&2; exit 2; }; FILE="$1"; shift ;;
    esac
  done
}

check_headings() {
  local h line prev=0
  for h in "${HEADINGS[@]}"; do
    line="$(heading_line "$h")"
    if [[ -z "$line" ]]; then
      v missing-heading "## $h"
      continue
    fi
    if (( line <= prev )); then
      v missing-heading "## $h out of order"
    fi
    prev="$line"
  done
}

check_recreate() {
  local val
  val="$(recreate_value)"
  if [[ "$val" != possible && "$val" != needs-context ]]; then
    v recreate "Recreate is possible or needs-context"
  fi
  if [[ "$READY" == true && "$val" != possible ]]; then
    v ready-recreate "Recreate is possible"
  fi
}

check_gaps() {
  if [[ "$READY" != true ]]; then
    return 0
  fi
  if [[ -z "$(heading_line Gaps)" ]]; then
    return 0
  fi
  if [[ "$(section_body Gaps | sed '/^[[:space:]]*$/d' | head -n 1)" != none ]]; then
    v gaps "Gaps is none"
  fi
}

check_ready_sections() {
  local h
  if [[ "$READY" != true ]]; then
    return 0
  fi
  for h in "${HEADINGS[@]:0:7}"; do
    if ! filled "$h"; then
      v empty-section "## $h"
    fi
  done
}

check_evidence() {
  local body
  if [[ "$READY" != true ]]; then
    return 0
  fi
  body="$(section_body Evidence)"
  if ! printf '%s\n' "$body" | grep -Eq 'https?://|[[:alnum:]._-]+/[[:alnum:]./_-]+|[[:alnum:]._-]+\.(sh|md|png|webm|mp4|txt|log)'; then
    v evidence "Evidence has a path or URL"
  fi
}

check_fix() {
  if [[ "$READY" != true ]]; then
    return 0
  fi
  if ! section_body "Root-cause hypotheses" | grep -qiE 'fix'; then
    v hypothesis-fix "each hypothesis names a fix"
  fi
}

emit() {
  jq -Rn --arg f "$FILE" \
    '{file:$f, violations:[inputs | select(length>0) | split("\t") | {rule:.[0], detail:.[1]}]} | .ok = (.violations|length==0)' \
    <<<"$1"
  [[ -z "$1" ]]
}

usage() {
  cat <<'USAGE'
Usage: check-bug-writeup.sh FILE [--ready]   (-h|--help)
Validates a bug writeup. Stdout JSON: {file, ok, violations[{rule, detail}]}
Checks
  missing-heading   the seven writeup headings, Evidence, Recreate, in order
  empty-section     (--ready) each of those seven has prose
  recreate          Recreate is possible or needs-context
  ready-recreate    (--ready) Recreate is possible
  gaps              (--ready) Gaps is none when the heading exists
  evidence          (--ready) Evidence has a path or URL
  hypothesis-fix    (--ready) Root-cause hypotheses names a fix
Exit: 0 clean, 1 violations, 2 usage or missing file
USAGE
}

heading_line() { md_prose "$FILE" | grep -n -xF "## $1" | head -n 1 | cut -d: -f1; }

filled() {
  local body
  body="$(section_body "$1" | sed '/^[[:space:]]*$/d; /^|/d; /^#/d')"
  [ -n "$body" ]
}

recreate_value() { section_body Recreate | sed '/^[[:space:]]*$/d' | head -n 1; }

section_body() {
  md_prose "$FILE" | awk -v h="## $1" '$0==h{f=1;next} /^## /{f=0} f{print}'
}

v() { printf '%s\t%s\n' "$1" "$2"; }

main "$@"
