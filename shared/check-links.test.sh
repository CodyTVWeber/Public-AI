#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

tool="$here/check-links.sh"
root="$TMPROOT/repo"
mkdir -p "$root/development/g/a" "$root/development/g/b" "$root/shared"
printf '%s\n' '# B' > "$root/development/g/b/b.md"
printf '%s\n' '# A' '[b](../b/b.md#top) [web](https://x.example/y) [anchor](#a)' '```' '[skip](../nope.md)' '```' > "$root/development/g/a/a.md"
printf '%s\n' '[rule](../development/g/b/b.md)' > "$root/shared/r.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "resolving links pass" 0 $?
assert_eq "resolving links are quiet" "" "$out"

printf '%s\n' '[gone](../b/missing.md)' >> "$root/development/g/a/a.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "broken link fails" 1 $?
assert_contains "names the file and target" "$out" "development/g/a/a.md -> ../b/missing.md"

"$tool" --help >/dev/null; assert_rc "help exits 0" 0 $?
"$tool" --bogus >/dev/null 2>&1; assert_rc "bad flag is usage" 2 $?
finish
