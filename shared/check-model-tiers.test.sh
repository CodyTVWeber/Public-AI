#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

check="$here/check-model-tiers.sh"
tree="$TMPROOT/tree"
mkdir -p "$tree/shared"

cat > "$tree/shared/pick-model.md" <<'EOF2'
## Tiers

| Tier | Capability |
|---|---|
| `smart` | best |
| `fast` | cheap |

## Tree

| Job | Tier |
|---|---|
| Plan | `smart` |
EOF2

write_ids() {
  { printf '| Provider | Tier | Model | Verified |\n|---|---|---|---|\n'; cat; printf '\n## Sources\n\n| Provider | Page |\n|---|---|\n| Acme | x |\n'; } > "$tree/shared/model-ids.md"
}

write_ids <<'EOF2'
| Acme | `smart` | a-1 | 2026-01-02 |
| Acme | `fast` | a-0 | Not verified: no page |
EOF2
"$check" --root "$tree" 2>/dev/null; assert_rc "complete table passes" 0 $?

write_ids <<'EOF2'
| Acme | `smart` | a-1 | 2026-01-02 |
| Acme | `fast` | a-0 | 2026-01-02 |
| Beta | `smart` | b-1 | 2026-01-02 |
EOF2
err="$("$check" --root "$tree" 2>&1)"; rc=$?
assert_rc "missing tier row fails" 1 $rc
assert_contains "missing row names provider and tier" "$err" "Beta has no row for tier fast"

write_ids <<'EOF2'
| Acme | `smart` | a-1 | 2026-01-02 |
| Acme | `fast` | a-0 | 2026-01-02 |
| Acme | `huge` | a-2 | 2026-01-02 |
EOF2
err="$("$check" --root "$tree" 2>&1)"
assert_contains "unknown tier named" "$err" "unknown tier huge"

write_ids <<'EOF2'
| Acme | `smart` | a-1 | yes |
| Acme | `fast` | a-0 | 2026-01-02 |
EOF2
err="$("$check" --root "$tree" 2>&1)"; rc=$?
assert_rc "undated row fails" 1 $rc
assert_contains "undated row named" "$err" "Acme smart Verified cell"

write_ids </dev/null
"$check" --root "$tree" 2>/dev/null; assert_rc "empty table fails" 1 $?

"$check" --root "$TMPROOT/none" 2>/dev/null; assert_rc "missing files exit 2" 2 $?

"$check" 2>/dev/null; assert_rc "repo table covers every tier" 0 $?

finish
