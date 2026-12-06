#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF2'
Usage: check-test-time.sh [TIMINGS] [-h|--help]
Compares per-file test times against repo/test-times.tsv (TEST_TIMES_BASELINE overrides).
TIMINGS: file of "<seconds><TAB><file>" lines; omitted -> runs repo/run-all.sh --timings.
Machine factor = median(current/baseline) over files in both (>=5 shared, else 1; never below 1).
Baselines are scaled by it, so a uniformly slower or loaded machine passes. Fails (exit 1) when:
  - total grows over the scaled total by max(5%, 2s)
  - a file exceeds factor x 1.2 of baseline and grows over scaled baseline by >1s
  - a file absent from the baseline takes over 2s x factor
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
  function median(arr, n,   i, j, t) {
    for (i = 2; i <= n; i++) { t = arr[i]; for (j = i - 1; j >= 1 && arr[j] > t; j--) arr[j+1] = arr[j]; arr[j+1] = t }
    return n % 2 ? arr[(n+1)/2] : (arr[n/2] + arr[n/2+1]) / 2
  }
  NR == FNR { base[$2] = $1; bt += $1; next }
  { cur[++n] = $1; name[n] = $2; total += $1 }
  END {
    k = 0
    for (i = 1; i <= n; i++) if ((name[i] in base) && base[name[i]] > 0.2) ratio[++k] = cur[i] / base[name[i]]
    factor = 1
    if (k >= 5) { factor = median(ratio, k); if (factor < 1) factor = 1 }
    printf "machine factor %.2f (%d shared files%s)\n", factor, k, (k >= 5 ? "" : ", too few to scale")
    sbt = 0
    for (i = 1; i <= n; i++) {
      f = name[i]; t = cur[i]
      if (f in base) {
        b = base[f] * factor
        if (t > b * (1 + 0.2) && t - b > 1) { printf "SLOW %s: %.1fs vs scaled baseline %.1fs (x%.2f; allowed x%.2f and +1s)\n", f, t, b, t / base[f], factor * 1.2; bad = 1 }
      } else if (t > 2 * factor) { printf "NEW  %s: %.1fs (new files must stay under %.1fs)\n", f, t, 2 * factor; bad = 1 }
    }
    sbt = bt * factor
    m = sbt * 0.05; if (m < 2) m = 2
    if (total > sbt + m) { printf "TOTAL %.1fs vs scaled baseline %.1fs (allowed +%.1fs)\n", total, sbt, m; bad = 1 }
    if (!bad && total < bt * 0.8) printf "faster: %.1fs vs baseline %.1fs; refresh with repo/run-all.sh --timings repo/test-times.tsv\n", total, bt
    if (bad) print "over budget: speed the test up, or edit repo/test-times.tsv in this change to accept it"
    exit bad ? 1 : 0
  }
' "$baseline" "$timings"
