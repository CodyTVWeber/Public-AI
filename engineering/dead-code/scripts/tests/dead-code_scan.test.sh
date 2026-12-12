#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

scan="$here/../dead-code_scan.sh"
dangling="$here/../dead-code_dangling-refs.sh"
testonly="$here/../dead-code_test-only.sh"

tree() {
  local d="$1"
  mkdir -p "$d/src" "$d/docs"
  printf '%s\n' 'export function live() { return 1 }' > "$d/src/live.js"
  printf '%s\n' 'import { live } from "./live.js"' 'live()' > "$d/src/main.js"
  printf '%s\n' '# ok' '[live](../src/live.js)' > "$d/docs/a.md"
}

"$scan" --help >/dev/null
assert_rc "help exits 0" 0 $?
"$scan" --bogus >/dev/null 2>&1
assert_rc "bad flag is usage" 2 $?

clean="$TMPROOT/clean"
tree "$clean"
out="$("$scan" --root "$clean" 2>&1)"
assert_rc "clean tree passes" 0 $?
assert_eq "clean tree is quiet" "" "$out"

dead="$TMPROOT/unreachable"
tree "$dead"
printf '%s\n' 'export function x() {' '  return 1' '  leftover()' '}' > "$dead/src/dead.js"
out="$("$scan" --root "$dead" --group unreachable 2>&1)"
assert_rc "unreachable fails" 1 $?
assert_contains "names unreachable" "$out" "unreachable"
assert_contains "points at leftover" "$out" "src/dead.js"

unused="$TMPROOT/unused"
tree "$unused"
printf '%s\n' 'import leftover from "fs"' 'export function x() { return 1 }' > "$unused/src/unused.js"
out="$("$scan" --root "$unused" --group unused-symbol 2>&1)"
assert_rc "unused import fails" 1 $?
assert_contains "names unused-symbol" "$out" "unused-symbol"
assert_contains "names leftover" "$out" "leftover"

broke="$TMPROOT/dangling"
tree "$broke"
printf '%s\n' '[gone](missing.md)' > "$broke/docs/b.md"
printf '%s\n' '# nobody points here' > "$broke/docs/orphan.md"
out="$("$dangling" --root "$broke" 2>&1)"
assert_rc "broken markdown link fails" 1 $?
assert_contains "dangling group" "$out" "dangling-ref"
assert_contains "names missing target" "$out" "missing.md"
assert_not_contains "orphan is not dangling" "$out" "orphan.md"

imp="$TMPROOT/import"
tree "$imp"
printf '%s\n' 'import { x } from "./nope.js"' > "$imp/src/badimp.js"
out="$("$dangling" --root "$imp" 2>&1)"
assert_rc "missing relative import fails" 1 $?
assert_contains "unresolved import" "$out" "./nope.js"

seam="$TMPROOT/testonly"
tree "$seam"
printf '%s\n' 'export function onlyTestsCallMe() { return 1 }' 'export function alsoProd() { return 2 }' > "$seam/src/seams.js"
printf '%s\n' 'import { alsoProd } from "./seams.js"' 'alsoProd()' > "$seam/src/app.js"
mkdir -p "$seam/src/tests"
printf '%s\n' 'import { onlyTestsCallMe, alsoProd } from "../seams.js"' 'onlyTestsCallMe()' 'alsoProd()' > "$seam/src/tests/seams.test.js"
out="$("$testonly" --root "$seam" 2>&1)"
assert_rc "test-only prod fails" 1 $?
assert_contains "dead prod tag" "$out" "DEAD (prod-unreachable)"
assert_contains "migrate to tests" "$out" "Migrate into the test system"
assert_contains "names the export" "$out" "onlyTestsCallMe"
assert_not_contains "shared prod export stays" "$out" "alsoProd"

zomb="$TMPROOT/zombie"
tree "$zomb"
printf '%s\n' '{"dependencies":{"leftpadpkg":"*","usedpkg":"*"}}' > "$zomb/package.json"
printf '%s\n' 'import x from "usedpkg"' 'x()' > "$zomb/src/deps.js"
out="$("$scan" --root "$zomb" --group zombie-dep 2>&1)"
assert_rc "unused npm dep fails" 1 $?
assert_contains "zombie group" "$out" "zombie-dep"
assert_contains "names leftpadpkg" "$out" "leftpadpkg"
assert_not_contains "usedpkg stays" "$out" "usedpkg"
assert_contains "deptry not pipdeptree" "$out" "deptry (pipdeptree only prints the tree)"
assert_contains "js tools" "$out" "knip"

py="$TMPROOT/py"
tree "$py"
printf '%s\n' 'leftpadpkg' 'usedpkg' > "$py/requirements.txt"
printf '%s\n' 'import usedpkg' > "$py/app.py"
out="$("$scan" --root "$py" --group zombie-dep 2>&1)"
assert_rc "unused python dep fails" 1 $?
assert_contains "python leftover" "$out" "leftpadpkg"

finish
