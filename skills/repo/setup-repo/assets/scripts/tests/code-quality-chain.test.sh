#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/cc-lib.sh"
new_tmp

fx Chain.kt <<'FIX'
fun parse(raw: String?): List<String> {
    return raw.orEmpty().split(",").map { it.trim() }.filter { it.isNotEmpty() }
}
FIX
expect_rule "four chained calls on one line" Chain.kt long-chain
assert_eq "long-chain is a warning" "warn" "$(severity_of Chain.kt long-chain)"

fx Short.kt <<'FIX'
fun parse(raw: String?): List<String> {
    return raw.orEmpty().split(",").map { it.trim() }
}
FIX
expect_no_rule "three chained calls" Short.kt long-chain

fx multi.ts <<'FIX'
export function parse(raw: string) {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join("|");
}
FIX
expect_rule "chain continued across lines" multi.ts long-chain

fx steps.ts <<'FIX'
export function parse(raw: string) {
  const items = raw.split(",");
  const trimmed = items.map((item) => item.trim());
  return trimmed.filter(Boolean);
}
FIX
expect_no_rule "named steps" steps.ts long-chain

fx chain.test.ts <<'FIX'
it("chains", () => {
  expect(a.b().c().d().e()).toBe(1);
});
FIX
expect_no_rule "test files skipped" chain.test.ts long-chain

fx imports.kt <<'FIX'
import a.b.c.d.e.f
FIX
expect_no_rule "import line" imports.kt long-chain

finish
