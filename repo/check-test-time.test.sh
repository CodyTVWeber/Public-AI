#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp

script="$here/check-test-time.sh"
export TEST_TIMES_BASELINE="$TMPROOT/base.tsv"

tsv() { local f="$1"; shift; : > "$f"; while [ $# -gt 0 ]; do printf '%s\t%s\n' "$1" "$2" >> "$f"; shift 2; done; }
check() { out="$("$script" "$TMPROOT/now.tsv" 2>&1)"; rc=$?; }

tsv "$TEST_TIMES_BASELINE" 10 a.test.sh 10 b.test.sh 0.5 c.test.sh

tsv "$TMPROOT/now.tsv" 10 a.test.sh 10 b.test.sh 0.5 c.test.sh
check; assert_rc "equal passes" 0 $rc

tsv "$TMPROOT/now.tsv" 11.5 a.test.sh 10 b.test.sh 0.5 c.test.sh
check; assert_rc "file +15% passes" 0 $rc

tsv "$TMPROOT/now.tsv" 13 a.test.sh 8 b.test.sh 0.5 c.test.sh
check; assert_rc "file +30% fails" 1 $rc
assert_contains "names slow file" "$out" "SLOW a.test.sh"

tsv "$TEST_TIMES_BASELINE" 2 a.test.sh 2 b.test.sh
tsv "$TMPROOT/now.tsv" 2.9 a.test.sh 2 b.test.sh
check; assert_rc "small file +0.9s passes (1s floor)" 0 $rc
tsv "$TMPROOT/now.tsv" 3.1 a.test.sh 2 b.test.sh
check; assert_rc "small file +1.1s fails" 1 $rc

tsv "$TEST_TIMES_BASELINE" 10 a.test.sh 10 b.test.sh 10 c.test.sh 10 d.test.sh 10 e.test.sh 10 f.test.sh 10 g.test.sh 10 h.test.sh 10 i.test.sh 10 j.test.sh
tsv "$TMPROOT/now.tsv" 10.5 a.test.sh 10.5 b.test.sh 10.5 c.test.sh 10.5 d.test.sh 10.5 e.test.sh 10.5 f.test.sh 10.5 g.test.sh 10.5 h.test.sh 10.5 i.test.sh 10.5 j.test.sh
check; assert_rc "total +5% passes" 0 $rc
tsv "$TMPROOT/now.tsv" 11.1 a.test.sh 11.1 b.test.sh 11.1 c.test.sh 11.1 d.test.sh 11.1 e.test.sh 11.1 f.test.sh 11.1 g.test.sh 11.1 h.test.sh 11.1 i.test.sh 11.1 j.test.sh
check; assert_rc "total +11% fails" 1 $rc
assert_contains "names total" "$out" "TOTAL"

tsv "$TEST_TIMES_BASELINE" 10 a.test.sh
tsv "$TMPROOT/now.tsv" 10 a.test.sh 1.9 new.test.sh
check; assert_rc "new file under 2s passes" 0 $rc
tsv "$TMPROOT/now.tsv" 10 a.test.sh 2.5 new.test.sh
check; assert_rc "new file over 2s fails" 1 $rc
assert_contains "names new file" "$out" "NEW  new.test.sh"

tsv "$TMPROOT/now.tsv" 5 a.test.sh
check; assert_rc "much faster passes" 0 $rc
assert_contains "refresh hint" "$out" "refresh with"

out="$("$script" "$TMPROOT/missing.tsv" 2>&1)"; assert_rc "missing timings" 2 $?
out="$("$script" --bogus 2>&1)"; assert_rc "bad flag" 2 $?
out="$(TEST_TIMES_BASELINE="$TMPROOT/none.tsv" "$script" "$TMPROOT/now.tsv" 2>&1)"; assert_rc "missing baseline" 2 $?
finish
