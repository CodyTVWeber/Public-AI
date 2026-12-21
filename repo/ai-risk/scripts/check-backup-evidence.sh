#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: check-backup-evidence.sh [BASE] [-h|--help]

When .ai/environments.json lists deployed environments and the change tier is
medium or high, requires .ai/backup-evidence.json to record a backup of schema
and data for each named environment, taken before deploy
(shared/recoverable-change.md). Missing environments file skips the check.
Default BASE is the merge-base with origin default branch.

Stdout: JSON {ok, skipped?, missing[]}
Exit: 0 clean or skipped, 1 missing evidence, 2 usage, 3 precondition
EOF
}

base=""
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  -*) usage >&2; exit 2 ;;
  *) base="$1" ;;
esac
[[ $# -le 1 ]] || { usage >&2; exit 2; }

root="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "check-backup-evidence: not a git repo" >&2; exit 3; }
cd "$root"

env_file=".ai/environments.json"
evidence_file=".ai/backup-evidence.json"

if [ ! -f "$env_file" ]; then
  printf '%s\n' '{"ok":true,"skipped":"no declared environments","missing":[]}'
  exit 0
fi

if [ -z "$base" ]; then
  for ref in "$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)" origin/main origin/master main master; do
    [ -n "$ref" ] && git rev-parse --verify --quiet "$ref" >/dev/null && { base="$ref"; break; }
  done
fi
[ -n "$base" ] || { echo "check-backup-evidence: no base ref found" >&2; exit 3; }

tier="$("$here/classify-tier.sh" "$base" | jq -r .tier)"
if [ "$tier" = low ]; then
  printf '%s\n' '{"ok":true,"skipped":"low tier","missing":[]}'
  exit 0
fi

needed="$(jq -c '.environments // []' "$env_file")"
if [ ! -f "$evidence_file" ]; then
  jq -nc --argjson needed "$needed" '{ok:false,missing:$needed}'
  exit 1
fi

missing="$(jq -c --argjson needed "$needed" '
  ($needed) as $n
  | [.environments[]? | select(.schema == true and .data == true and .taken_before_deploy == true) | .name] as $have
  | [$n[] | select(. as $e | $have | index($e) | not)]
' "$evidence_file")"

if [ "$missing" = "[]" ]; then
  printf '%s\n' '{"ok":true,"missing":[]}'
  exit 0
fi
jq -nc --argjson missing "$missing" '{ok:false,missing:$missing}'
exit 1
