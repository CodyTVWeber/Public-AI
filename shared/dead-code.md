# Dead code and dangling references

A clean codebase has **zero dangling references and zero dead code**. That floor covers every group in this file.

| Group | Miss | Fix |
|---|---|---|
| Dead / unreachable | Statement or branch no path can reach | Delete it, or restore a live path |
| Unused symbols | Import, variable, parameter, function, class, or file with no reference | Remove it |
| Dangling / stale refs | Pointer whose target is missing (import, config key, env, path, URL, doc or agent-file link). Opposite of an orphaned target | Repoint or delete the pointer |
| Test-only production | Production function referenced only by tests: **DEAD (prod-unreachable)** | Migrate into the test system as a helper or fixture. Never keep as a production seam |
| Unused dependencies | Package in a manifest that nothing imports | Remove it from the manifest |

## Tools

Script findings are the decision ([deterministic-checks](deterministic-checks.md)). Language tools when present:

| Language | Unreachable / unused symbols | Unused dependencies |
|---|---|---|
| Python | Vulture | **deptry** (`pipdeptree` only prints the tree; it does not find unused deps) |
| JS / TS | ESLint unused | depcheck, knip |
| Rust | | cargo-udeps, cargo-machete |
| Go | | `go mod tidy`, then diff |
| Any | SonarQube S1763, S1128, S1481, S1144; MISRA C Rule 2.1 | |

Pack scripts (`engineering/dead-code/scripts/`): `dead-code_scan.sh`, `dead-code_dangling-refs.sh`, `dead-code_test-only.sh`. Group catalog: `dead-code_buckets.json`. This pack's markdown-link hook: `shared/check-links.sh`.

AI judges only what those scripts cannot see: dynamic loads, re-exports, binary CLI use, generated code, live URLs, stale env keys.

## Not this rule

| Keep | Why |
|---|---|
| Historical docs | Frozen on purpose ([docs-current-or-dated](docs-current-or-dated.md)) |
| Vendor redirects | Pointers ([agent-source](agent-source.md)) |
| `copies.list` pairs | Install copies, not leftovers |

Enforced by: `dead-code` skill; review-code-quality, review-logic, review-dependencies, review-tests; `setup-repo` copies this file into `.ai/rules/`.
