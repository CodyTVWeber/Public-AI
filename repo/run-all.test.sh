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
assert_contains "help documents jobs" "$("$runner" --help)" "--jobs"
assert_contains "help documents changed" "$("$runner" --help)" "--changed"
"$runner" --changed >/dev/null 2>&1; assert_rc "changed needs a base" 2 $?
"$runner" --bogus >/dev/null 2>&1; assert_rc "unknown flag is a usage error" 2 $?
"$runner" --jobs 0 >/dev/null 2>&1; assert_rc "zero jobs is a usage error" 2 $?
"$runner" --jobs x >/dev/null 2>&1; assert_rc "non-numeric jobs is a usage error" 2 $?

out="$(env -u RUN_ALL_JOBS RUN_ALL_LOAD=1000 "$runner" --fast 2>&1)"
assert_contains "heavy load drops to one test file at a time" "$out" "running 1 test files at once"
out="$(RUN_ALL_LOAD=1000 RUN_ALL_JOBS=3 "$runner" --fast 2>&1)"
assert_not_contains "explicit jobs ignore load" "$out" "at once"
out="$(env -u RUN_ALL_JOBS RUN_ALL_LOAD=0 "$runner" --fast 2>&1)"
assert_not_contains "idle machine runs at full width" "$out" "at once"

rm "$tree/development/demo/bad.test.mjs"
printf '#!/usr/bin/env bash\nsleep 2\necho ran-nap\n' > "$tree/shared/nap1.test.sh"
cp "$tree/shared/nap1.test.sh" "$tree/shared/nap2.test.sh"
start=$(date +%s)
out="$("$runner" --fast --jobs 4 2>&1)"; rc=$?
elapsed=$(( $(date +%s) - start ))
assert_rc "parallel run passes" 0 $rc
assert_contains "parallel run keeps test output" "$out" "ran-nap"
assert_contains "parallel run counts every file" "$out" "5 test files, 0 failed, 0 skipped"
[ "$elapsed" -lt 4 ]; assert_rc "parallel run overlaps sleeping tests" 0 $?

printf '#!/usr/bin/env bash\nexit 1\n' > "$tree/shared/broken.test.sh"
chmod +x "$tree/shared/broken.test.sh"
out="$("$runner" --fast -j 4 2>&1)"; rc=$?
assert_rc "parallel failure fails the run" 1 $rc
assert_contains "parallel failure is named" "$out" "FAIL"
assert_contains "parallel failure counted" "$out" "1 failed"
g="$TMPROOT/g"
mkdir -p "$g/repo" "$g/repo/setup-repo/assets/scripts/tests" "$g/docs"
cp "$here"/run-all.sh "$here"/activate-*.mjs "$here"/activate-ai.map "$here/test-lib.sh" "$g/repo/"
rm -f "$g"/repo/activate-*.test.mjs
printf '#!/usr/bin/env bash\necho ran-asset\n' > "$g/repo/setup-repo/assets/scripts/tool.sh"
printf '#!/usr/bin/env bash\necho ran-asset-test\n' > "$g/repo/setup-repo/assets/scripts/tests/tool.test.sh"
printf 'a\n' > "$g/docs/a.md"
git -C "$g" init -q -b main
git -C "$g" add -A
git -C "$g" -c user.email=t@t -c user.name=t commit -q -m base
printf '#!/usr/bin/env bash\necho changed\n' > "$g/repo/setup-repo/assets/scripts/tool.sh"
git -C "$g" -c user.email=t@t -c user.name=t commit -q -am script
out="$(node "$g/repo/activate-ai.mjs" HEAD~1 --root "$g" --print tests)"
assert_contains "changed script selects its asset test" "$out" "repo/setup-repo/assets/scripts/tests/tool.test.sh"
printf '#!/usr/bin/env bash\necho changed2\n' > "$g/repo/setup-repo/assets/scripts/tests/tool.test.sh"
git -C "$g" -c user.email=t@t -c user.name=t commit -q -am test
out="$(node "$g/repo/activate-ai.mjs" HEAD~1 --root "$g" --print tests)"
assert_contains "changed test selects itself" "$out" "repo/setup-repo/assets/scripts/tests/tool.test.sh"
printf 'b\n' > "$g/docs/a.md"
git -C "$g" -c user.email=t@t -c user.name=t commit -q -am docs
out="$("$g/repo/run-all.sh" --changed HEAD 2>&1)"
assert_contains "base equal to HEAD warns" "$out" "WARNING base HEAD equals HEAD"
assert_contains "docs-only run says nothing was checked" "$out" "nothing was checked"
assert_contains "docs-only run selects 0" "$out" "0 test files"
finish
