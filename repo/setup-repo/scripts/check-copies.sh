#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-copies.sh [--fix]
Keeps byte-identical copies equal to their canonical files. The manifest repo/setup-repo/scripts/copies.list holds one
line per rule: `canonical<TAB>copy`, or `!canonical` to exclude a path from a glob.
  canonical may be a glob (rules/*.md); then copy is a directory ending in `/`, and files in that
  directory with no canonical source count as drift.
  --fix   copy canonical over the copy and delete copies with no canonical source
Stdout: JSON {drift:[{file,issue}]}   Exit: 0 in sync, 1 drift, 2 usage
EOF2
}

fix=0
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --fix) fix=1 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
list="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/copies.list"
[ -f "$list" ] || { echo "check-copies: missing $list" >&2; exit 2; }

drift=()
wanted=()
froms=()
tos=()
excludes=$'\n'
dirs=()

note() { drift+=("$1"$'\t'"$2"); }

is_excluded() {
  local rest="${excludes#*$'\n'}" line
  while [ -n "$rest" ]; do
    line="${rest%%$'\n'*}"
    [ "$line" = "$1" ] && return 0
    [ "$rest" = "$line" ] && return 1
    rest="${rest#*$'\n'}"
  done
  return 1
}

queue() {
  froms+=("$1")
  tos+=("$2")
  wanted+=("$2")
}

copy_over() {
  mkdir -p "$(dirname "$root/$2")"
  cp "$root/$1" "$root/$2"
}

digest_lines() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -- "$@"
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -- "$@"
  else
    return 1
  fi
}

classify_pair() {
  local from="$1" to="$2"
  if [ ! -f "$root/$from" ]; then
    note "$from" "canonical file missing"
  elif [ ! -f "$root/$to" ]; then
    note "$to" "missing copy of $from"
    [ "$fix" -eq 1 ] && copy_over "$from" "$to"
  else
    both_from+=("$from")
    both_to+=("$to")
  fi
}

write_pairs() {
  local i from to
  abs=()
  : > "$work/pairs"
  for i in "${!both_from[@]}"; do
    from="${both_from[$i]}"
    to="${both_to[$i]}"
    abs+=("$root/$from" "$root/$to")
    printf '%s\t%s\t%s\t%s\n' "$root/$from" "$root/$to" "$from" "$to" >> "$work/pairs"
  done
}

note_drifts() {
  local to from
  while IFS=$'\t' read -r to from; do
    note "$to" "differs from $from"
    [ "$fix" -eq 1 ] && copy_over "$from" "$to"
  done
}

content_drift() {
  local lines
  [ ${#both_from[@]} -eq 0 ] && return 0
  write_pairs
  if ! lines="$(digest_lines "${abs[@]}")"; then cmp_pairs; return 0; fi
  printf '%s\n' "$lines" > "$work/hashes"
  note_drifts < <(awk '
    NR == FNR { hash[substr($0, 67)] = substr($0, 1, 64); next }
    { split($0, a, "\t"); if (hash[a[1]] != hash[a[2]]) print a[4] "\t" a[3] }
  ' "$work/hashes" "$work/pairs")
}

cmp_pairs() {
  local i from to
  for i in "${!both_from[@]}"; do
    from="${both_from[$i]}"
    to="${both_to[$i]}"
    cmp -s "$root/$from" "$root/$to" && continue
    note "$to" "differs from $from"
    [ "$fix" -eq 1 ] && copy_over "$from" "$to"
  done
}

expand_glob() {
  local pattern="$1" dir="$2" f rel
  for f in "$root"/$pattern; do
    [ -f "$f" ] || continue
    rel="${f#"$root"/}"
    is_excluded "$rel" && continue
    queue "$rel" "$dir$(basename "$f")"
  done
  dirs+=("$dir")
}

list_present() {
  local dir f
  : > "$work/present"
  for dir in "${dirs[@]+"${dirs[@]}"}"; do
    for f in "$root/$dir"*; do
      [ -f "$f" ] || continue
      printf '%s\n' "${f#"$root"/}" >> "$work/present"
    done
  done
}

scan_orphans() {
  local rel
  list_present
  [ -s "$work/present" ] || return 0
  printf '%s\n' "${wanted[@]+"${wanted[@]}"}" > "$work/wanted"
  if [ -s "$work/wanted" ]; then
    orphans="$(awk 'NR == FNR { w[$0] = 1; next } $0 != "" && !($0 in w)' "$work/wanted" "$work/present")"
  else
    orphans="$(cat "$work/present")"
  fi
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    note "$rel" "copy has no canonical source"
    [ "$fix" -eq 1 ] && rm "$root/$rel"
  done <<< "$orphans"
}

emit_drift() {
  if [ ${#drift[@]} -eq 0 ]; then
    echo '{"drift":[]}'
    return 0
  fi
  printf '%s\n' "${drift[@]}" | jq -Rnc '[inputs | select(length > 0) | split("\t") | {file:.[0], issue:(.[1:] | join("\t"))}] | {drift:.}'
}

while IFS=$'\t' read -r canonical _; do
  case "$canonical" in
    '!'*) excludes="$excludes${canonical#!}"$'\n' ;;
  esac
done < "$list"

both_from=()
both_to=()
while IFS=$'\t' read -r canonical copy; do
  case "$canonical" in
    ""|'!'*) continue ;;
  esac
  case "$canonical" in
    *'*'*) expand_glob "$canonical" "$copy" ;;
    *) queue "$canonical" "$copy" ;;
  esac
done < "$list"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
for i in "${!froms[@]}"; do
  classify_pair "${froms[$i]}" "${tos[$i]}"
done
content_drift
scan_orphans
emit_drift
[ ${#drift[@]} -eq 0 ] && exit 0
[ "$fix" -eq 1 ] && exit 0
exit 1
