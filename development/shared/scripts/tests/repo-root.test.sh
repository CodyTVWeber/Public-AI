#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

root_sh="$here/../repo-root.sh"
out="$(bash -c '. "$1"; repo_root' _ "$root_sh")"
assert_eq "git top level" "$(git rev-parse --show-toplevel)" "$out"

mkdir -p "$TMPROOT/ng"
out="$(bash -c 'cd "$1"; . "$2"; repo_root' _ "$TMPROOT/ng" "$root_sh")"
assert_eq "cwd when not a git repo" "$(cd "$TMPROOT/ng" && pwd)" "$out"

finish
