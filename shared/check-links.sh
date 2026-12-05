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

scan_roots() {
  [ -d "$root/skills" ] && printf '%s\0' "$root/skills"
  [ -d "$root/rules" ] && printf '%s\0' "$root/rules"
  [ -d "$root/shared" ] && printf '%s\0' "$root/shared"
  for domain in development repo understand writing life engineering experimental start-here; do
    [ -d "$root/$domain" ] && printf '%s\0' "$root/$domain"
  done
}

bad=0
while IFS= read -r -d '' tree; do
  while IFS= read -r -d '' file; do
    dir="$(dirname "$file")"
    while IFS= read -r target; do
      path="${target%%#*}"
      [ -n "$path" ] || continue
      case "$path" in
        http://*|https://*|mailto:*|*'<'*|*'{'*|*'$'*|*'*'*|*YYYY*) continue ;;
      esac
      if [ ! -e "$dir/$path" ]; then
        printf 'check-links: %s -> %s\n' "${file#"$root"/}" "$target" >&2
        bad=1
      fi
    done < <(awk '/^[[:space:]]*```/{f=!f; next} !f{gsub(/`[^`]*`/,""); s=$0; while (match(s, /\]\([^) ]+\)/)) {print substr(s, RSTART+2, RLENGTH - 3); s=substr(s, RSTART+RLENGTH)}}' "$file")
  done < <(find "$tree" -type f -name '*.md' -not -path '*/setup-repo/assets/*' -print0 2>/dev/null)
done < <(scan_roots)
exit "$bad"