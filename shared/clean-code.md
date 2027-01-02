---
paths:
  - "**/*.{js,jsx,ts,tsx,mjs,cjs,py,java,kt,kts,go,rs,rb,php,cs,swift,sh,sql}"
---
# Clean code (portable floor)

**Scope:** all added code + every touched or moved line. Splitting without cleaning ≠ done.
Project rules may extend this; this is the floor.

## Self-check before every commit (touched files)

1. No added comments ([ban-comments.md](ban-comments.md)); moved code carries fewer than before
2. File ≤ ~200 lines (hard stop ~400); one responsibility; extract before growing. Hotspot scan: [check-complexity.sh](check-complexity.sh) (default file-lines threshold 300 sits between warn and hard)
3. Function body ≤ the `CC_FUNC_SIZE` warn cap (default `b`: ~20 lines of logic)
4. Params: 0-1 ideal, 2 ok, 3 painful, 4+ → prefer a redesign. An options object is allowed only when the thing is genuinely configurable and needs dynamic configuration. Same bar for values a function or hook returns; do not nest an object to game the count. Component props are params: past 4, redesign per Parameters
5. Nesting ≤ 2-3; early return / guard clause over pyramids. No nested ternaries: a named function with early returns
6. Public/entry points on top, private helpers below; callers above callees. Definitions sit below their usages: a companion object, constants, and test helper functions go at the bottom of the class or file. A helper or extension with one caller is private and sits beside that caller, never in a separate public file. Component body: hooks → handlers → effects → early returns → JSX
7. Non-trivial try/catch and log-and-throw branches live in named functions
8. Magic numbers → named constants (numbers, not UI copy: item 16)
   - Constants are `UPPER_SNAKE_CASE`: `MAX_RETRIES`, not `maxRetries`
   - One block per file, at the bottom (item 6), never a declaration above each use; shared across files → one constants module
   - Bad: `const TIMEOUT_MS = 500;` above `fetchA`, `const RETRY_LIMIT = 3;` above `fetchB`. Good: both in one block below the functions
   - Generated output (codegen) is exempt: fix the generator, never hand-edit the output
9. No parameter mutation: compute and return; caller assigns. If mutation is the point, name says so
10. Enum over boolean when outcome has a name
11. One definition per business rule; never duplicate a predicate or allow-list
12. Names match their own docs; if they disagree, rename. Follow the framework naming convention (components and types PascalCase, hooks `use…`)
13. Docs are current or historical, never a diff narrative ([docs-current-or-dated.md](docs-current-or-dated.md)). Code states what it can; a doc is for the rest
14. Functional chain of 2+ transforming calls (`map`, `filter`, `flatMap`, `associate`, `distinct`, `sorted`, `groupBy`, `any`, ...) inside a larger function, or any chain that needs a comment to read → private function named for what it computes (`unionOfPostalCodes(ids)`, `parseCsvList(raw)`). A name replaces the comment ([ban-comments.md](ban-comments.md)). Same rule for any self-contained block a reader can name (multi-step logic, deep conditional, JSX unit such as a list row): named function or component; same file is fine
15. Names tell what the thing talks to. Repository = persistence only. A port or adapter that calls an external service is a Gateway or Client, never a Repository. `fetch*` = external call; `find*` and `get*` = local or database lookup, never an external call
16. UI copy (labels, headings, messages) is not a constant: write it inline in the component that renders it. No `copy`, `strings`, or `constants` file gathering text. Shared only when 3+ components use the same string, lifted per [business-capability-structure](business-capability-structure.md) DRY
17. One reason, one place ([easy-to-change.md](easy-to-change.md)). Two modules for the same reason is a miss
18. Ask the neighbor ([easy-to-change.md](easy-to-change.md))
19. No shared writable cell ([easy-to-change.md](easy-to-change.md))
20. Zero dangling references and zero dead code ([dead-code.md](dead-code.md))

## Comments

- Canonical: [ban-comments.md](ban-comments.md). Added or touched code ships with no comments
- Pre-commit check blocks added comment. Rename or extract instead
- Empty catch stays forbidden: call named helper, e.g. `ignoreOptionalFailure(err)`
- Optional and probe paths return `undefined` or merge only defined fields; no loosely typed boolean "failed" flags

## Never-nester

| Prefer | Avoid |
|---|---|
| Early return / continue / throw | `if (ok) { huge block }` |
| Guard clauses | Deep if/else pyramids |
| Flat sequential steps | try inside if inside try |

## try/catch and fail-fast → named functions

Non-trivial `try`/`catch`, or log-then-throw / log-then-fall-back, lives in a named function stating the attempt (`readCachedProfile()`, `failToLoad(file)`). Orchestrators call helpers; no long try blocks or inline `?: run { ... }` chains.

## Parameters

- Default: do not edit arguments. `const next = withTotals(order)`, not `order.total = …`
- Mutation OK for setters and builders; function name must read "writes into this argument"
- Never pass down data a shared query or store hook already provides; the consumer reads it
- Props or returns past the bar: leaf reads shared hook or context → pass the record → children/slots → compound component with tiny local context → boolean pair → union → split. An options object is allowed only when the thing is genuinely configurable and needs dynamic configuration
- No render-callback props where slots work. No re-export shims or convenience barrels; callers import the defining module
- Prefer configured path aliases over deep relative chains across top-level folders; same-feature imports stay relative
- Splitting a large module: prefer an internal collaborator built in place over threading an added dependency through every caller
- State placement: server or cache state in a query cache; app-wide UI in context; local UI in component state; complex logic in custom hooks

## Docs describe the present

- State how system works now: "Retries use exponential backoff", not "this replaced the fixed delay"
- No `STATUS:` banners
- History only in historical docs: a date-named file, `doc-<n>.md`, an ADR, a postmortem
- Plan still worked from = live: rewrite in place as decisions change

## Tests

- Assert what happens. No assertion for a scenario the code cannot produce (absence checks fine when guarding real risk, e.g. leaked secrets)
- No test for a case that never exists (removed feature, retired branch, impossible state): always passes, pins nothing. Removing a feature deletes its tests; no "renders nothing / returns null" test for removed case ([delete-replaced](delete-replaced.md))
- Consolidate: extend existing test's setup before adding a test
- Short names that state the scenario; group by behavior
- Whole-object assertions over field-by-field
- Small factories with defaulted params next to usage; no shared god setup
- Production code only tests call (function, export, flag, param, branch) is **DEAD (prod-unreachable)**: migrate it into the test tree as a helper or fixture. Never keep it as a production seam ([dead-code](dead-code.md), [delete-replaced](delete-replaced.md))

## Size exceptions

Generated code, type barrels, pure data tables, migrations, large fixtures. No mass refactors of untouched files unless tasked. Touching a file leaves it smaller and quieter. Hotspot or complexity cleanup, branch reduction, dedupe: [Coverage before simplify](tests.md#coverage-before-simplify) before the edit.

## Enforcement

- Write to this floor while editing. `code-quality-check.sh` (shipped by `setup-repo`) checks self-check items 1-10, 14, 15, 18, and 19 on changed lines: after every edit (agent hook; Claude `PostToolUse`), when the agent stops (Claude `Stop`), at git pre-commit (`--staged`). Errors fail that step; warnings advise
- Item 6 is `function-order` (warn): a caller below its callee, or a private helper above a public function in the same block. Cycles are skipped. A Kotlin `companion object` above the functions of its class and a private test helper above the tests are the same rule. Constants, single-caller placement across files, and JS test helpers are review judgment
- Item 14 is `long-chain` (warn) when 4+ calls, or 3+ transform calls beside other statements, chain in one expression; 2-transform chains stay review judgment
- Item 15 is `repository-naming` (warn) for a Kotlin or Java `*Repository` in a file that uses a Feign or HTTP client; the `fetch` / `find` / `get` verbs stay review judgment
- Item 18 is `train-wreck` (warn). The hop rule is [easy-to-change.md](easy-to-change.md)
- Item 19 is `mutable-global` (warn). The cell rule is [easy-to-change.md](easy-to-change.md)
- Item 20 is `dead-code_scan.sh` plus language tools in [dead-code.md](dead-code.md). AI judges dynamic loads, live URLs, and stale env keys
- A body that is one `if` with no `else`, once the function reaches 8 logic lines, is `guard-clause` (warn)
- Judgment stays with review: item 5's nested-ternary rule, item 11 (one definition per rule), 12 (names match docs), 14 and 18 below the script threshold, 17 (which reason, which second site). Item 13 is `lint-docs.sh`. Item 17 also loads the `easy-to-change` skill
- Function length profiles (`CC_FUNC_SIZE` or repo-root `.func-size` line `size: a|b|c`; default `b`). `CC_FUNC_WARN` / `CC_FUNC_ERROR` override the pair

| Profile | Warn | Error |
|---|---|---|
| `a` | 40 | 80 |
| `b` (default) | 20 | 40 |
| `c` | 50 | 100 |

- Other thresholds are env vars (`CC_NEST_ERROR`, ...); `code-quality-check.sh -h` lists them. `CC_SKIP=1` and `CLEAN_CODE_SKIP=1` skip a run and say so on stderr; fix the code instead of skipping
