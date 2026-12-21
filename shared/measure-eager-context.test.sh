#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

tool="$here/measure-eager-context.sh"
home="$TMPROOT/home"
root="$TMPROOT/pack"

skill() {
  mkdir -p "$1/$2"
  printf '%s\n' '---' "name: $2" "description: $3" "${4:-}" '---' '# Body' > "$1/$2/SKILL.md"
}

mkdir -p "$home/.claude/rules" "$root"
skill "$home/.claude/skills" aa "dddd"
skill "$home/.claude/skills" bb "dddd" "disable-model-invocation: true"
skill "$root/.claude/skills" aa "dddd"
printf '%s' "0123456789" > "$home/.claude/rules/one.md"
printf '%s\n' '---' 'paths: ["**/*.ts"]' '---' 'scoped' > "$home/.claude/rules/two.md"
printf '%s' "01234567890123456789" > "$root/AGENTS.md"
printf '%s' "0123456789" > "$root/CLAUDE.md"

num() { printf '%s' "$1" | jq -r "$2"; }

out="$("$tool" --home "$home" --scenario outside)"; assert_rc "outside runs" 0 $?
assert_eq "disabled skill excluded" 6 "$(num "$out" '.roots[0].bytes')"
assert_eq "paths rule excluded" 10 "$(num "$out" '.rules.bytes')"
assert_eq "outside has no entry" 0 "$(num "$out" '.entry.bytes')"
assert_eq "outside total" 16 "$(num "$out" '.total.bytes')"
assert_eq "tokens round up" 4 "$(num "$out" '.total.tokens')"

out="$("$tool" --home "$home" --root "$root" --scenario checkout)"; assert_rc "checkout runs" 0 $?
assert_eq "double listing counted twice" 12 "$(num "$out" '.roots[0].bytes + .roots[1].bytes')"
assert_eq "entry sums AGENTS and CLAUDE" 30 "$(num "$out" '.entry.bytes')"
assert_eq "checkout total" 52 "$(num "$out" '.total.bytes')"

printf '%s\n' '{"checkoutClaudeTokens": 5}' > "$TMPROOT/tight.json"
out="$("$tool" --home "$home" --root "$root" --scenario checkout --budget "$TMPROOT/tight.json" 2>&1 >/dev/null)"; assert_rc "over token budget exits 1" 1 $?
assert_contains "names the key" "$out" "checkoutClaudeTokens"

printf '%s\n' '{"agentsMd": 10}' > "$TMPROOT/agents.json"
out="$("$tool" --home "$home" --root "$root" --scenario checkout --budget "$TMPROOT/agents.json" 2>&1 >/dev/null)"; assert_rc "over agentsMd exits 1" 1 $?
assert_contains "names agentsMd" "$out" "agentsMd"

printf '%s\n' '{"userRulesFile": 1}' > "$TMPROOT/ai.json"
"$tool" --home "$home" --root "$root" --scenario checkout --budget "$TMPROOT/ai.json" >/dev/null 2>&1; assert_rc "missing input skips its budget" 0 $?

printf '%s\n' '{"outsideTokens": 100}' > "$TMPROOT/ok.json"
"$tool" --home "$home" --scenario outside --budget "$TMPROOT/ok.json" >/dev/null 2>&1; assert_rc "within budget exits 0" 0 $?

"$tool" --home "$home" --scenario bogus >/dev/null 2>&1; assert_rc "bad scenario exits 2" 2 $?

finish
