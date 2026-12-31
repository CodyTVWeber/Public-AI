#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
root="$(cd "$here/../../../.." && pwd)"
tiers="$root/repo/ai-risk/rules/risk-tiers.md"
log="$root/docs/2026-12-31-additive-low-migrations.md"

text="$(cat "$tiers")"
assert_contains "AC-8 additive-Low" "$text" "additive"
assert_contains "AC-8 row level security" "$text" "ROW LEVEL SECURITY"
assert_contains "AC-8 locked-down grants" "$text" "locked-down"
assert_contains "AC-8 consumer opt-in" "$text" "opt-in"
assert_contains "AC-8 graceful approach" "$text" "graceful approach"
assert_not_contains "AC-8 drops one-file gate" "$text" "one migration in the PR"
assert_not_contains "AC-8 drops rollback gate" "$text" "rollback or down step"

[ -f "$log" ] && body="$(cat "$log")" || body=""
assert_contains "AC-9 date" "$body" "Date: 2026-12-31"
assert_contains "AC-9 approval line" "$body" "owner approved 2026-12-31"

finish
