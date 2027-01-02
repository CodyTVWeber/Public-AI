#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-migration-repair.sh [BASE] [--declare text] [-h|--help]

Fails when a diff repairs migration history (edit/rename/delete of a committed
migration, or a migration-repair / history-table write) unless the change
carries both trailers Repair-Approved-By and Backup (human adds approval;
shared/hosted-database-changes.md). Default BASE is the merge-base with the
origin default branch.

Stdout: JSON {ok, skipped?, repair, approved, missing[], reasons[]}
Exit: 0 clean or skipped, 1 missing approval, 2 usage, 3 precondition
EOF
}

base=""
declare_text="${AI_RISK_DECLARE-}"
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --declare) declare_text="$2"; shift 2 ;;
    -*) usage >&2; exit 2 ;;
    *)
      [ -z "$base" ] || { usage >&2; exit 2; }
      base="$1"
      shift
      ;;
  esac
done

root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "check-migration-repair: not a git repo" >&2
  exit 3
}
cd "$root"

if [ -z "$base" ]; then
  for ref in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" origin/main origin/master main master; do
    [ -n "$ref" ] && git rev-parse --verify --quiet "$ref" >/dev/null && { base="$ref"; break; }
  done
fi
[ -n "$base" ] || { echo "check-migration-repair: no base ref found" >&2; exit 3; }
mb="$(git merge-base "$base" HEAD 2>/dev/null)" || {
  echo "check-migration-repair: cannot resolve base: $base" >&2
  exit 3
}

files=()
while IFS= read -r -d '' f; do files+=("$f"); done < <(
  git diff --name-only -z "$mb" --
  git ls-files --others --exclude-standard -z
)

if [ "${#files[@]}" -eq 0 ]; then
  printf '%s\n' '{"ok":true,"skipped":"no changed files","repair":false,"approved":false,"missing":[],"reasons":[]}'
  exit 0
fi

[ -z "$declare_text" ] && declare_text="$(git log --format=%B "$mb"..HEAD 2>/dev/null || true)"

extra=(--root "$root" --base "$mb")
[ -n "$declare_text" ] && extra+=(--declare "$declare_text")
node "$here/check-migration-repair.mjs" "${extra[@]}" -- "${files[@]}"
