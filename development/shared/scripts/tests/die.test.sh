#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$here/../../../../repo/test-lib.sh"

die_sh="$here/../die.sh"
out="$(bash -c '. "$1"; die 7 "missing tool: git"' _ "$die_sh" 2>&1)" || rc=$?
assert_rc "status" 7 "$rc"
assert_eq "message" "missing tool: git" "$out"

finish
