#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$here/../../../../repo/test-lib.sh"
. "$here/../doc-flags.sh"
new_tmp

file="$TMPROOT/doc.md"
printf '%s\n' 'Title: x' > "$file"
errors=()
flag_fill_in
assert_eq "plain doc" 0 "${#errors[@]}"

printf '%s\n' 'Metric: {{rate}}' > "$file"
errors=()
flag_fill_in
assert_eq "fill-in left" "placeholder: fill-in left" "${errors[0]}"

printf '%s\n' 'Confirmed by: Ada' > "$file"
errors=()
flag_unconfirmed
assert_eq "named confirmation" 0 "${#errors[@]}"

printf '%s\n' 'Confirmed by: none' > "$file"
errors=()
flag_unconfirmed
assert_eq "none is unnamed" "confirmed: Confirmed by: names nobody" "${errors[0]}"

printf '%s\n' 'Confirmed by:' > "$file"
errors=()
flag_unconfirmed
assert_eq "blank is unnamed" "confirmed: Confirmed by: names nobody" "${errors[0]}"

finish
