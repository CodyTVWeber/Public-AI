#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOT'
Usage: before-fresh.sh <before.json> <base-ref> [--repo DIR]
Decides whether early "before" evidence (implement's before worker) still holds.
Reuse when before.json lists existing files and no path the branch touches differs between its base_sha and the current merge-base of <base-ref> and HEAD.
Prints JSON {reuse, reason, base_sha, merge_base, touched[]}. Exit: 0 reuse, 1 recapture, 2 usage.
EOT
}

emit() {
  jq -nc --argjson reuse "$1" --arg reason "$2" --arg base "${base_sha:-}" --arg mb "${merge_base:-}" \
    --arg touched "${touched:-}" '{reuse:$reuse,reason:$reason,base_sha:$base,merge_base:$mb,touched:($touched|split("\n")|map(select(length>0)))}'
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
esac
[ $# -ge 2 ] || { usage >&2; exit 2; }
json="$1"; ref="$2"; shift 2
repo="."
while [ $# -gt 0 ]; do
  case "$1" in
    --repo) [ $# -ge 2 ] || { usage >&2; exit 2; }; repo="$2"; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

base_sha=""; merge_base=""; touched=""

[ -f "$json" ] || { emit false "no before.json"; exit 1; }
base_sha="$(jq -r '.base_sha // empty' "$json" 2>/dev/null)"
[ -n "$base_sha" ] || { emit false "before.json has no base_sha"; exit 1; }
git -C "$repo" cat-file -e "$base_sha^{commit}" 2>/dev/null || { emit false "base_sha not in repo"; exit 1; }
merge_base="$(git -C "$repo" merge-base "$ref" HEAD 2>/dev/null)" || { emit false "no merge-base with $ref"; exit 1; }

dir="$(cd "$(dirname "$json")" && pwd)"
files="$(jq -r '.files[]? // empty' "$json" 2>/dev/null)"
[ -n "$files" ] || { emit false "before.json lists no files"; exit 1; }
while IFS= read -r f; do
  case "$f" in /*) p="$f" ;; *) p="$dir/$f" ;; esac
  [ -e "$p" ] || { emit false "missing file $f"; exit 1; }
done <<EOF2
$files
EOF2

touched="$(git -C "$repo" diff --name-only "$merge_base" HEAD)"
paths=()
while IFS= read -r t; do [ -z "$t" ] || paths+=("$t"); done <<EOF2
$touched
EOF2

if git -C "$repo" diff --quiet "$base_sha" "$merge_base" -- ${paths[@]+"${paths[@]}"}; then
  emit true "touched paths unchanged since base_sha"; exit 0
fi
emit false "base moved under touched paths"; exit 1
