#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-test-time.sh [TIMINGS] [-h|--help]
Compares per-file test times against repo/test-times.tsv (TEST_TIMES_BASELINE overrides).
TIMINGS: file of "<seconds><TAB><file>" lines; omitted -> runs repo/run-all.sh --timings.
Fails (exit 1) when:
  - total grows over max(5%, 2s)
  - a file exceeds its baseline by max(20%, 1s)
  - a file absent from the baseline takes over 2s
Prints a refresh hint when the total is under 80% of baseline.
Raise a baseline only by editing test-times.tsv in the same change.
Exit: 0 within budget, 1 over budget, 2 usage or missing input
EOF2
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
baseline="${TEST_TIMES_BASELINE:-$here/test-times.tsv}"
timings=""
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  -*) usage >&2; exit 2 ;;
  *) timings="${1:-}" ;;
esac
[ -f "$baseline" ] || { echo "check-test-time: no baseline $baseline" >&2; exit 2; }
if [ -z "$timings" ]; then
  timings="$(mktemp "${TMPDIR:-/tmp}/test-times.XXXXXX")"
  trap 'rm -f "$timings"' EXIT
  "$here/run-all.sh" --timings "$timings" >/dev/null 2>&1 || { echo "check-test-time: test run failed" >&2; exit 2; }
fi
[ -f "$timings" ] || { echo "check-test-time: no timings $timings" >&2; exit 2; }

awk -F'\t' '
  NR == FNR { base[$2] = $1; bt += $1; next }
  { t = $1; f = $2; total += t
    if (f in base) {
      b = base[f]; m = b * 0.2; if (m < 1) m = 1
      if (t > b + m) { printf "SLOW %s: %.1fs vs baseline %.1fs (allowed +%.1fs)\n", f, t, b, m; bad = 1 }
    } else if (t > 2) { printf "NEW  %s: %.1fs (new files must stay under 2s)\n", f, t; bad = 1 }
  }
  END {
    m = bt * 0.05; if (m < 2) m = 2
    if (total > bt + m) { printf "TOTAL %.1fs vs baseline %.1fs (allowed +%.1fs)\n", total, bt, m; bad = 1 }
    if (!bad && total < bt * 0.8) printf "faster: %.1fs vs baseline %.1fs; refresh with repo/run-all.sh --timings repo/test-times.tsv\n", total, bt
    if (bad) print "over budget: speed the test up, or edit repo/test-times.tsv in this change to accept it"
    exit bad ? 1 : 0
  }
' "$baseline" "$timings"
