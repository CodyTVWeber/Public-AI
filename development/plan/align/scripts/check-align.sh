#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$here/../../../shared/scripts/md-fields.sh"
. "$here/../../../shared/scripts/die.sh"
. "$here/check-align_doc.sh"
. "$here/check-align_link.sh"

USAGE='Usage: check-align.sh [DIR]   (-h|--help)
Validates an align topic dir (default: cwd). Stdout JSON {dir, violations[{rule,file,line,detail}]}.
Exit: 0 clean, 1 violations, 2 usage, 3 DIR missing'

v() { printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4"; }

check_required() {
  [[ -f "$DIR/alignment.md" ]] || v missing-file alignment.md 0 "$ABSENT"
  [[ "$(aligned_value)" == yes ]] || return 0
  [[ -f "$DIR/spec.md" ]] || v missing-file spec.md 0 "$ABSENT"
  [[ -f "$DIR/glossary.md" ]] || v missing-file glossary.md 0 "$ABSENT"
}

check_bodies() {
  [[ -f "$DIR/spec.md" ]] && check_spec_body
  [[ -f "$DIR/glossary.md" ]] && check_headings glossary.md "${GLOSSARY_HEADINGS[@]}"
  [[ -f "$DIR/alignment.md" ]] && check_alignment_body
  [[ -f "$DIR/spec.md" && -f "$DIR/glossary.md" ]] && check_terms
}

run_checks() {
  check_required
  check_bodies
  scan_markdown
}

main() {
  case "${1:-}" in -h|--help) printf '%s\n' "$USAGE"; exit 0 ;; esac
  [[ $# -le 1 ]] || die 2 "$USAGE"
  DIR="${1:-.}"
  [[ -d "$DIR" ]] || die 3 "check-align: not a directory: $DIR"
  DIR="$(cd "$DIR" && pwd)"
  local out
  out="$(run_checks)"
  jq -Rn --arg dir "$DIR" '{dir:$dir, violations:[inputs | select(length > 0) | split("\t") | {rule:.[0], file:.[1], line:(.[2]|tonumber), detail:.[3]}]}' <<<"$out"
  [[ -z "$out" ]]
}

main "$@"
