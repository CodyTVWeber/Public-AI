#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/lib/contract-review_pack.sh"

main() {
  local dir json
  [ $# -ge 1 ] || { usage >&2; exit 2; }
  case "$1" in -h|--help) usage; exit 0 ;; -*) usage >&2; exit 2 ;; esac
  [ $# -eq 1 ] || { usage >&2; exit 2; }
  dir="${1%/}"
  require_dir "$dir" "$LABEL"
  json="$(report "$dir")"
  printf '%s\n' "$json"
  [ "$(jq -r '.ok' <<<"$json")" = true ]
}

report() {
  local dir="$1"
  jq -n --argjson anchors "$(anchors "$dir")" --argjson refs "$(refs "$dir")" '
    ($refs - $anchors) as $dangling
    | {refs: $refs, dangling: $dangling, ok: (($dangling | length) == 0)}
  '
}

anchors() {
  local dir="$1" rel
  {
    while IFS= read -r rel; do
      file_anchor "$rel"
      heading_anchors "$(pack_abs "$dir" "$rel")"
    done < <(pack_rel_docs "$dir")
  } | normalize_lines
}

refs() {
  local dir="$1"
  {
    grep -RhoE --include='*.md' --include='*.txt' \
      -e "$REF_RE" "$dir" || true
  } | normalize_lines
}

file_anchor() {
  local stem="${1##*/}"
  stem="${stem%.*}"
  stem="${stem//-/ }"
  printf '%s\n' "$stem"
}

heading_anchors() {
  awk '
    /^#+/ {
      line = $0
      sub(/^#+[[:space:]]*/, "", line)
      if (match(line, /^(Exhibit|Schedule|Attachment|Annex)[[:space:]]+[A-Za-z0-9]+/)) {
        print substr(line, RSTART, RLENGTH)
        next
      }
      if (match(line, /^[0-9]+(\.[0-9]+)*/)) {
        print "section " substr(line, RSTART, RLENGTH)
      }
    }
  ' "$1"
}

normalize_lines() {
  awk '{
    line = tolower($0)
    gsub(/[[:space:]]+/, " ", line)
    gsub(/^ | $/, "", line)
    if (length(line)) print line
  }' | sort -u | jq -R . | jq -s .
}

usage() {
  cat <<'USAGE'
Usage: contract-review_xref-check.sh DIR
Cross-references: Exhibit/Schedule/Attachment/Annex ids and Section numbers.
Anchors: headings and file stems. Dangling = refs with no anchor.
Stdout: {refs, dangling, ok}
Exit: 0 ok, 1 dangling, 2 usage, 3 missing
USAGE
}

LABEL=contract-review_xref-check
REF_RE='(Exhibit|Schedule|Attachment|Annex)[[:space:]]+[A-Za-z0-9]+|Section[[:space:]]+[0-9]+(\.[0-9]+)*'
main "$@"
