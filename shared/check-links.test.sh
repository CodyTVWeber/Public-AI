#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

tool="$here/check-links.sh"
root="$TMPROOT/repo"
mkdir -p "$root/understand/g/a" "$root/understand/g/b" "$root/shared"
printf '%s\n' '# B' > "$root/understand/g/b/b.md"
printf '%s\n' '# A' '[b](../b/b.md#top) [web](https://x.example/y) [anchor](#a)' '```' '[skip](../nope.md)' '```' > "$root/understand/g/a/a.md"
printf '%s\n' '[rule](../understand/g/b/b.md)' > "$root/shared/r.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "resolving links pass" 0 $?
assert_eq "resolving links are quiet" "" "$out"

printf '%s\n' '[gone](../b/missing.md)' >> "$root/understand/g/a/a.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "broken link fails" 1 $?
assert_contains "names the file and target" "$out" "understand/g/a/a.md -> ../b/missing.md"

printf '%s\n' '```' '[hidden](../b/nope.md)' > "$root/understand/g/a/open.md"
printf '%s\n' '[real](nope.md)' > "$root/understand/g/b/z.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "open fence does not hide the next file" 1 $?
assert_contains "next file still checked" "$out" "understand/g/b/z.md -> nope.md"
assert_not_contains "open fence stays in its file" "$out" "open.md"

"$tool" --help >/dev/null; assert_rc "help exits 0" 0 $?
"$tool" --bogus >/dev/null 2>&1; assert_rc "bad flag is usage" 2 $?
finish
