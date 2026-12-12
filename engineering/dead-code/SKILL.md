---
name: dead-code
description: >
  Audit unreachable code, unused symbols, dangling references, test-only
  production code, and unused dependencies. Use when cleaning an area, or for
  "dead code", "unused import", "broken link", "zombie dependency".
argument-hint: "[area or --root DIR]"
---

# Dead code

Floor: [dead-code](../../shared/dead-code.md). A clean codebase has **zero dangling references and zero dead code**.

## Run

1. `engineering/dead-code/scripts/dead-code_scan.sh [--root DIR] [--group ID]`
2. Read stderr. Script findings are the decision ([deterministic-checks](../../shared/deterministic-checks.md))
3. Judge only gaps: dynamic loads, re-exports, generated code, live URLs, stale env keys

| Group | Script | Fix |
|---|---|---|
| Unreachable | `dead-code_scan.sh --group unreachable` | Delete, or restore a live path |
| Unused symbols | `--group unused-symbol` | Remove the unreferenced name |
| Dangling refs | `dead-code_dangling-refs.sh` (not orphans) | Repoint or delete the pointer |
| Test-only prod | `dead-code_test-only.sh` | Label is `DEAD (prod-unreachable)`. Migrate into test helpers or fixtures |
| Unused deps | `--group zombie-dep` | Remove from the manifest. Python: **deptry** (`pipdeptree` only prints the tree). JS/TS: depcheck, knip. Rust: cargo-udeps, cargo-machete. Go: `go mod tidy` then diff |

Buckets: `scripts/dead-code_buckets.json`. This pack's markdown-link hook: `shared/check-links.sh`.

## Never

- Keep a production function only tests call as a "test seam"
- Treat an orphaned file as a dangling reference
- Re-judge a finding the script already emitted
