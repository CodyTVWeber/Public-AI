#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/lib/contract-review_pack.sh"

main() {
  local dir expected_file spec docs json
  read_args "$@"
  dir="$ARG_DIR"
  expected_file="$ARG_EXPECTED"
  dir="${dir%/}"
  require_dir "$dir" "$LABEL"
  [ -z "$expected_file" ] || require_file "$expected_file" "$LABEL"
  spec="$(load_spec "$dir" "$expected_file")"
  docs="$(pack_rel_docs "$dir" | jq -R . | jq -s .)"
  json="$(report "$dir" "$(jq -nc --argjson spec "$spec" --argjson docs "$docs" '{spec:$spec,docs:$docs}')")"
  printf '%s\n' "$json"
  [ "$(jq -r '.ok' <<<"$json")" = true ]
}

read_args() {
  ARG_DIR=""
  ARG_EXPECTED=""
  while [ $# -gt 0 ]; do
    case "$1" in
      -h|--help) usage; exit 0 ;;
      --expected)
        [ $# -ge 2 ] || { usage >&2; exit 2; }
        ARG_EXPECTED="$2"
        shift 2
        ;;
      -*) usage >&2; exit 2 ;;
      *) [ -z "$ARG_DIR" ] || { usage >&2; exit 2; }; ARG_DIR="$1"; shift ;;
    esac
  done
  [ -n "$ARG_DIR" ] || { usage >&2; exit 2; }
}

load_spec() {
  local dir="$1" file="$2"
  if [ -n "$file" ]; then
    spec_from_file "$file"
  elif [ -f "$dir/set.json" ]; then
    spec_from_file "$dir/set.json"
  else
    spec_from_cover "$dir"
  fi
}

spec_from_file() {
  jq -c '
    if type == "array" then {expected:., conditional:[], terms:[]}
    else {
      expected: (.expected // []),
      conditional: (.conditional // []),
      terms: (.terms // [])
    } end
  ' "$1"
}

spec_from_cover() {
  local cover="$1/cover-note.md"
  [ -f "$cover" ] || { jq -nc '{expected:[],conditional:[],terms:[]}'; return; }
  awk '
    /^\s*[-*][[:space:]]+/ {
      line = $0
      cond = (tolower(line) ~ /if any|if applicable|optional|when attached/)
      if (match(line, /[A-Za-z0-9._/-]+\.(md|txt)/)) {
        name = substr(line, RSTART, RLENGTH)
        if (cond) print "conditional\t" name
        else print "expected\t" name
      }
    }
  ' "$cover" | jq -Rs '
    split("\n") | map(select(length > 0) | split("\t"))
    | {
        expected: map(select(.[0] == "expected") | .[1]),
        conditional: map(select(.[0] == "conditional") | .[1]),
        terms: []
      }
  '
}

report() {
  local dir="$1" payload="$2"
  jq -n --argjson p "$payload" --argjson defined "$(defined_terms "$dir")" '
    $p.docs as $docs
    | $p.spec as $spec
    | ($spec.expected // []) as $exp
    | ($spec.conditional // []) as $cond
    | ($spec.terms // []) as $want
    | ($exp - $docs - $cond) as $missing
    | ($docs - $exp - $cond) as $extra
    | ($cond - $docs) as $unattached
    | ($want - $defined) as $term_missing
    | {
        docs: $docs,
        expected: $exp,
        conditional: $cond,
        missing: $missing,
        extra: $extra,
        unattached: $unattached,
        terms: {defined: $defined, missing: $term_missing},
        ok: (($missing | length) == 0 and ($extra | length) == 0 and ($term_missing | length) == 0)
      }
  '
}

defined_terms() {
  { grep -RhoE --include='*.md' --include='*.txt' "$DEFN_RE" "$1" || true; } \
    | sed -E 's/^"//; s/" means$//' \
    | jq -R . | jq -s 'map(select(length > 0)) | unique'
}

usage() {
  cat <<'USAGE'
Usage: contract-review_doc-ledger.sh DIR [--expected FILE]
Document-set ledger for a contract packet.
Expected list: --expected JSON, else DIR/set.json, else list items in cover-note.md.
JSON expected: {expected:[], conditional:[], terms:[]} or a string array.
Stdout: {docs, expected, conditional, missing, extra, unattached, terms, ok}
Exit: 0 ok, 1 gaps, 2 usage, 3 missing
USAGE
}

LABEL=contract-review_doc-ledger
DEFN_RE='"[^"]+" means'
main "$@"
