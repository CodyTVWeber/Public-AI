#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-links.sh [--root DIR]
Skips setup-repo/assets (templates for other repos).
Fails when a relative markdown link under scanned trees does not resolve.
Skips fenced code, http(s)/mailto/#anchor targets, and targets with placeholders (<>, {}, $, *, YYYY).
Exit: 0 ok, 1 broken link, 2 usage
EOF2
}

root=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --root) root="${2:-}"; [ -n "$root" ] || { usage >&2; exit 2; }; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done
[ -n "$root" ] || root="$(git rev-parse --show-toplevel 2>/dev/null)" || { usage >&2; exit 2; }

LINK_AWK='
FNR == 1 { fenced = 0 }
/^[[:space:]]*```/ { fenced = !fenced; next }
fenced { next }
{
  line = $0
  gsub(/`[^`]*`/, "", line)
  while (match(line, /\]\([^) ]+\)/)) {
    target = substr(line, RSTART + 2, RLENGTH - 3)
    print FILENAME "\t" target
    line = substr(line, RSTART + RLENGTH)
  }
}
'

scan_roots() {
  [ -d "$root/shared" ] && printf '%s\0' "$root/shared"
  for domain in development repo understand writing life engineering experimental start-here; do
    [ -d "$root/$domain" ] && printf '%s\0' "$root/$domain"
  done
}

markdown_files() {
  local tree roots=()
  while IFS= read -r -d '' tree; do
    roots+=("$tree")
  done < <(scan_roots)
  [ ${#roots[@]} -eq 0 ] && return 0
  find "${roots[@]}" -type f -name '*.md' -not -path '*/setup-repo/assets/*' -print0 2>/dev/null
}

files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < <(markdown_files | sort -z)

bad=0
[ ${#files[@]} -eq 0 ] && exit 0
while IFS=$'\t' read -r file target; do
  [ -n "$file" ] || continue
  path="${target%%#*}"
  [ -n "$path" ] || continue
  case "$path" in
    http://*|https://*|mailto:*|*'<'*|*'{'*|*'$'*|*'*'*|*YYYY*) continue ;;
  esac
  if [ ! -e "${file%/*}/$path" ]; then
    printf 'check-links: %s -> %s\n' "${file#"$root"/}" "$target" >&2
    bad=1
  fi
done < <(awk "$LINK_AWK" "${files[@]}")
exit "$bad"
