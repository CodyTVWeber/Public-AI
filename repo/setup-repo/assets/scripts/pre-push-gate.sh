#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'USAGE'
Usage: pre-push-gate.sh [base-ref] [-h|--help]
Git pre-push entry point. Reads repo-root .mr-size through mr-size-mode.sh, then runs the
app, support, and docs size checks.
  standard (default, also when .mr-size or repo_type is absent): fail when any check is over
    its hard limit (app 1200, support 2400, docs 6000 unless MR_SIZE_* overrides)
  documentation: any size; the branch-size hard block is off
  risk-based: slice by risk group; a line-count hard block does not apply
No changes, no base ref, or a warning all pass.
Exit: 0 pass, 1 over a hard size limit
USAGE
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
esac
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/mr-size-mode.sh"
block="$(mr_size_hard_block)"
fail=0
ran=0
note_fail() {
  [ "$1" -eq 1 ] || return 0
  [ "$block" = off ] && return 0
  fail=1
}
for name in app support docs; do
  script="$here/check-mr-size-$name.sh"
  [ -x "$script" ] || continue
  ran=1
  "$script" "$@"
  note_fail "$?"
done
if [ "$ran" -eq 0 ]; then
  "$here/check-mr-size.sh" "$@"
  note_fail "$?"
fi
exit "$fail"
