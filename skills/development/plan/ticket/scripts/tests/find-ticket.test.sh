#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
new_tmp

tool="$here/../find-ticket.sh"
d="$TMPROOT/topic"
mkdir -p "$d"
printf '# Alignment: x\n\n## Status\n\nAligned: yes\nConfirmed by: owner\n' > "$d/alignment.md"

out="$("$tool" --ticket ABC-1 --branch main --dir "$d")"; rc=$?
assert_rc "arg wins" 0 "$rc"
assert_eq "arg source" arg "$(jq -r .source <<<"$out")"
assert_eq "arg ticket" ABC-1 "$(jq -r .ticket <<<"$out")"

out="$("$tool" --branch feature/XYZ-42-add-grid --dir "$d")"; rc=$?
assert_rc "branch key" 0 "$rc"
assert_eq "branch source" branch "$(jq -r .source <<<"$out")"
assert_eq "branch ticket" XYZ-42 "$(jq -r .ticket <<<"$out")"

out="$("$tool" --branch 'fix/#17-typo' --dir "$d")"
assert_eq "hash number" '#17' "$(jq -r .ticket <<<"$out")"

out="$("$tool" --branch plan/some-topic --dir "$d")"; rc=$?
assert_rc "none found" 1 "$rc"
assert_eq "found false" false "$(jq -r .found <<<"$out")"
assert_eq "ticket null" null "$(jq -c .ticket <<<"$out")"

for v in "none" "" "{{key or URL}}"; do
  printf 'Ticket: %s\n' "$v" >> "$d/alignment.md"
  "$tool" --branch main --dir "$d" >/dev/null; assert_rc "unfilled '$v'" 1 $?
  sed -i.bak '/^Ticket:/d' "$d/alignment.md"; rm "$d/alignment.md.bak"
done

printf 'Ticket: https://tracker.example.test/issues/9\n' >> "$d/alignment.md"
out="$("$tool" --branch main --dir "$d")"; rc=$?
assert_rc "alignment line" 0 "$rc"
assert_eq "alignment source" alignment "$(jq -r .source <<<"$out")"
assert_eq "alignment ticket" https://tracker.example.test/issues/9 "$(jq -r .ticket <<<"$out")"

"$tool" --branch main --dir "$TMPROOT/missing" >/dev/null 2>&1
assert_rc "missing dir" 3 $?
"$tool" --bogus >/dev/null 2>&1
assert_rc "bad flag" 2 $?
"$tool" -h >/dev/null 2>&1
assert_rc "help" 0 $?

finish
