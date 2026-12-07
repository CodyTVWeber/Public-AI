#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../wait-until.sh"
fast=(--timeout 1 --interval 0.05)

out="$("$tool" --help)"; rc=$?
assert_rc "help rc" 0 $rc
assert_contains "help names flags" "$out" "--exit-file"

"$tool" >/dev/null 2>&1; assert_rc "no condition" 2 $?
"$tool" --bogus >/dev/null 2>&1; assert_rc "unknown flag" 2 $?
"$tool" --match x --file "$TMPROOT" >/dev/null 2>&1; assert_rc "match without log" 2 $?
"$tool" --port abc >/dev/null 2>&1; assert_rc "bad port" 2 $?
"$tool" --file "$TMPROOT" --timeout >/dev/null 2>&1; assert_rc "missing value" 2 $?

"$tool" --file "$TMPROOT" "${fast[@]}"; assert_rc "existing file" 0 $?

out="$("$tool" --file "$TMPROOT/nope" --timeout 0.1 --interval 0.02 2>&1)"; rc=$?
assert_rc "missing file times out" 1 $rc
assert_contains "timeout names condition" "$out" "file $TMPROOT/nope"

printf 'booting\nerror: x\n' > "$TMPROOT/app.log"
out="$("$tool" --log "$TMPROOT/app.log" --match 'Started .* in' --timeout 0.1 --interval 0.02 2>&1)"; rc=$?
assert_rc "log miss times out" 1 $rc
assert_contains "timeout prints log tail" "$out" "error: x"

"$tool" --log "$TMPROOT/app.log" --match 'err(or)?:' "${fast[@]}"; assert_rc "log match" 0 $?

( sleep 0.1; touch "$TMPROOT/late" ) &
start=$SECONDS
"$tool" --file "$TMPROOT/late" --timeout 5 --interval 0.05; rc=$?
assert_rc "late file appears" 0 $rc
[ $((SECONDS - start)) -lt 3 ] && ok || bad "returns when ready, not at timeout"
wait

"$tool" --file "$TMPROOT" --file "$TMPROOT/nope" --timeout 0.1 --interval 0.02 >/dev/null 2>&1
assert_rc "all conditions must hold" 1 $?

if command -v nc >/dev/null 2>&1; then
  port=$((20000 + $$ % 20000))
  "$tool" --port "$port" --timeout 0.1 --interval 0.02 >/dev/null 2>&1
  assert_rc "closed port times out" 1 $?
  nc -l "$port" >/dev/null 2>&1 &
  lp=$!
  "$tool" --port "$port" --timeout 2 --interval 0.05 >/dev/null 2>&1
  assert_rc "open port" 0 $?
  wait $lp 2>/dev/null
fi

printf '0\n' > "$TMPROOT/ok.exit"
"$tool" --exit-file "$TMPROOT/ok.exit" "${fast[@]}"; assert_rc "exit-file zero" 0 $?
printf '3\n' > "$TMPROOT/bad.exit"
out="$("$tool" --log "$TMPROOT/app.log" --match 'never' --exit-file "$TMPROOT/bad.exit" "${fast[@]}" 2>&1)"; rc=$?
assert_rc "exit-file code propagates at once" 3 $rc
assert_contains "failed job shows log tail" "$out" "error: x"
: > "$TMPROOT/empty.exit"
"$tool" --exit-file "$TMPROOT/empty.exit" "${fast[@]}"; assert_rc "empty exit-file is 0" 0 $?
"$tool" --exit-file "$TMPROOT/none.exit" --timeout 0.1 --interval 0.02 >/dev/null 2>&1
assert_rc "exit-file absent times out" 1 $?

finish
