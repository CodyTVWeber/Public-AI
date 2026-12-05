#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp

tree="$TMPROOT/tree"
mkdir -p "$tree/shared" "$tree/development/demo" "$tree/repo"
cp "$here/run-all.sh" "$tree/repo/run-all.sh"
printf '#!/usr/bin/env bash\necho ran-quick\n' > "$tree/shared/quick.test.sh"
chmod +x "$tree/shared/quick.test.sh"
printf '#!/usr/bin/env bash\necho ran-slowpoke\n' > "$tree/development/demo/slowpoke.test.sh"
chmod +x "$tree/development/demo/slowpoke.test.sh"
printf 'slowpoke.test.sh\n' > "$tree/repo/slow.list"
printf 'import test from "node:test";\ntest("ok", () => {});\n' > "$tree/development/demo/unit.test.mjs"
runner="$tree/repo/run-all.sh"

out="$("$runner" 2>&1)"; rc=$?
assert_rc "default run passes" 0 $rc
assert_contains "default run includes quick tests" "$out" "ran-quick"
assert_contains "default run includes listed slow tests" "$out" "ran-slowpoke"
assert_contains "default run counts both" "$out" "3 test files, 0 failed, 0 skipped"

out="$("$runner" --fast 2>&1)"; rc=$?
assert_rc "fast run passes" 0 $rc
assert_contains "fast run includes quick tests" "$out" "ran-quick"
assert_not_contains "fast run skips listed tests" "$out" "ran-slowpoke"
assert_contains "fast run reports the skip" "$out" "2 test files, 0 failed, 1 skipped"

rm "$tree/repo/slow.list"
out="$("$runner" --fast 2>&1)"; assert_contains "fast run without a list runs everything" "$out" "ran-slowpoke"

printf '#!/usr/bin/env bash\nexit 1\n' > "$tree/shared/broken.test.sh"
chmod +x "$tree/shared/broken.test.sh"
"$runner" --fast >/dev/null 2>&1; assert_rc "a failing test fails the run" 1 $?

rm "$tree/shared/broken.test.sh"
printf 'import test from "node:test";\ntest("bad", () => { throw new Error("x"); });\n' > "$tree/development/demo/bad.test.mjs"
"$runner" --fast >/dev/null 2>&1; assert_rc "a failing mjs test fails the run" 1 $?

assert_contains "help documents the fast tier" "$("$runner" --help)" "--fast"
"$runner" --bogus >/dev/null 2>&1; assert_rc "unknown flag is a usage error" 2 $?
finish