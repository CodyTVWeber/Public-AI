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
names="a b c d e f g h i j"
mk() { local f="$1" m="$2" n="${3:-}"; : > "$f"; for x in $names; do case " $n " in *" $x "*) printf '%s\t%s.test.sh\n' "$(awk -v m="$m" 'BEGIN{print 10*m}')" "$x" >> "$f" ;; *) printf '%s\t%s.test.sh\n' 10 "$x" >> "$f" ;; esac; done; }
mk "$TMPROOT/now.tsv" 1.05 "$names"
check; assert_rc "total +5% passes" 0 $rc
mk "$TMPROOT/now.tsv" 1.3 "$names"
check; assert_rc "uniform 1.3x slower machine passes" 0 $rc
assert_contains "prints factor" "$out" "machine factor 1.30"
mk "$TMPROOT/now.tsv" 0.7 "$names"
check; assert_rc "uniform faster passes" 0 $rc
mk "$TMPROOT/now.tsv" 1.3 "$names"
{ grep -v 'a.test.sh' "$TMPROOT/now.tsv"; printf '20\ta.test.sh\n'; } > "$TMPROOT/now2.tsv"
mv "$TMPROOT/now2.tsv" "$TMPROOT/now.tsv"
check; assert_rc "one file 2x while others 1.3x fails" 1 $rc
assert_contains "names outlier" "$out" "SLOW a.test.sh"
mk "$TMPROOT/now.tsv" 1 "a"
{ grep -v 'a.test.sh' "$TMPROOT/now.tsv"; printf '5\ta.test.sh\n'; } > "$TMPROOT/now2.tsv"; mv "$TMPROOT/now2.tsv" "$TMPROOT/now.tsv"
check; assert_rc "one file faster passes" 0 $rc
mk "$TMPROOT/now.tsv" 1.5 "a b c d"
check; assert_rc "skewed total over scaled fails" 1 $rc
assert_contains "names total" "$out" "TOTAL"
tsv "$TMPROOT/now.tsv" 26 a.test.sh 10 b.test.sh 10 c.test.sh 10 d.test.sh
tsv "$TEST_TIMES_BASELINE" 10 a.test.sh 10 b.test.sh 10 c.test.sh 10 d.test.sh
check; assert_rc "under 5 shared files: no scaling" 1 $rc
assert_contains "too few note" "$out" "too few to scale"
mk "$TEST_TIMES_BASELINE" 1 ""
mk "$TMPROOT/now.tsv" 1.3 "$names"
{ cat "$TMPROOT/now.tsv"; printf '2.5\tnew.test.sh\n'; } > "$TMPROOT/now2.tsv"; mv "$TMPROOT/now2.tsv" "$TMPROOT/now.tsv"
check; assert_rc "new file cap scales with factor" 0 $rc
{ cat "$TMPROOT/now.tsv"; printf '2.7\tnew2.test.sh\n'; } > "$TMPROOT/now2.tsv"; mv "$TMPROOT/now2.tsv" "$TMPROOT/now.tsv"
check; assert_rc "new file over scaled cap fails" 1 $rc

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
