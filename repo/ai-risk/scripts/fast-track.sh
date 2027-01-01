#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: fast-track.sh [base-ref] [-h|--help]
       fast-track.sh --files <path>...

Eligible only when tier is low, every path is allowlisted, diff lines are under the
cap, and no path is denied (shared/fast-track.md). Reuses classify-tier and
stack-paths config. Prints JSON {eligible,changePath,reasons...} then
Change-Path: fast|full. Any miss means full change-pipeline.
Exit: 0 evaluated, 2 usage, 3 no base ref.
EOF
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
base=""
mb=""
files=()
use_files=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --files) use_files=1; shift; while [ $# -gt 0 ]; do files+=("$1"); shift; done ;;
    -*) usage >&2; exit 2 ;;
    *) base="$1"; shift ;;
  esac
done

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

if [ "$use_files" -eq 0 ]; then
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "fast-track: not a git repo" >&2; exit 3; }
  if [ -z "$base" ]; then
    for ref in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" origin/main origin/master main master; do
      [ -n "$ref" ] && git rev-parse --verify --quiet "$ref" >/dev/null && { base="$ref"; break; }
    done
  fi
  [ -n "$base" ] || { echo "fast-track: no base ref found; pass one or use --files" >&2; exit 3; }
  mb="$(git merge-base "$base" HEAD 2>/dev/null)" || { echo "fast-track: cannot resolve base: $base" >&2; exit 3; }
  while IFS= read -r -d '' f; do files+=("$f"); done < <(
    git diff --name-only -z "$mb" --
    git ls-files --others --exclude-standard -z
  )
  tier_json="$(cd "$root" && "$here/classify-tier.sh" "$base")"
else
  tier_json="$("$here/classify-tier.sh" --files ${files[@]+"${files[@]}"})"
fi

tier="$(printf '%s' "$tier_json" | jq -r .tier)"

lines=0
if [ -n "$mb" ]; then
  lines="$(git -C "$root" diff --numstat "$mb" -- ${files[@]+"${files[@]}"} | awk '{ a+=$1; d+=$2 } END { print a+d+0 }')"
elif [ "${#files[@]}" -gt 0 ]; then
  lines=0
  for f in "${files[@]}"; do
    [ -f "$f" ] || continue
    lines=$((lines + $(wc -l < "$f")))
  done
fi

args=(--root "$root" --tier "$tier" --lines "$lines" --)
[ "${#files[@]}" -gt 0 ] && args+=("${files[@]}")
node "$here/ai-risk_fast-track.mjs" "${args[@]}"
