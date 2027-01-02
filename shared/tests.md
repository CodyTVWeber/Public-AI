---
paths:
  - "**/*.{js,jsx,ts,tsx,mjs,cjs,py,java,kt,kts,go,rs,rb,php,cs,swift,sh,sql}"
---
# Tests

Shape, coverage, and cost of the suite. Names: [test-names](test-names.md). Database outcomes: [db-outcome-tests](db-outcome-tests.md). Plan rows and caps: [pyramid](../development/build/verify-change/references/pyramid.md).

## Shape

Counts are the whole suite. A case earns its place by failing for a reason no other case fails for.

| Layer | Count | Covers |
| --- | --- | --- |
| Deployed system, api | Lowest | Happy, critical, and common paths |
| Integration | Medium | One contract a unit test faked (database, HTTP, queue); two implementations that must agree (client vs server computation, mock vs real) |
| Unit | Many, not too many | Branches of one behavior, and its boundary values |

- Happy: success. Critical: failure is severe (auth, money, data loss, irreversible). Common: the path callers hit most. One case may be two of these
- Those few deployed cases cover all three. A common path that is already the happy case is not a second test. Common is not a reason to pass the cap
- Integration does not replay the unit list on a real collaborator. Prefer real behavior over mocks at seams
- One test per major outcome (success vs conflict) asserts the full invariant set for that outcome
- Unit: one case per changed branch, plus the boundary values that select it. Stop when another case fails only when a kept case also fails
- UI content that barely changes with input (copy, structure, classes, colors): one snapshot test of the small component, not an assertion per item. Cheap and covers the whole render. Behavior and branches keep explicit assertions. No snapshot of data-dependent output; no assertions on mock or library internals
- A wall of mocks to reach one branch is a production smell: extract a pure function or slice. Mocking at the I/O boundary stays fine
- Table cases: one assertion line, many inputs; start another table when the matcher or output shape changes; no loops inside cases
- A regression case added after a fix is proven by reintroducing the bug once and watching it fail

## Coverage

- Branch coverage is the bar on changed behavior. Line coverage follows it. A repo may keep a percentage gate as repo config (`.ai/coverage.json`); ordinary diffs still judge by covered branches, not by chasing a number
- A covered line with an uncovered branch is a miss. A line no branch reads is not a reason to add a test
- Every branch the diff adds or edits has a case, or the plan says why that branch cannot fire
- Boundary values of each input that selects a branch: empty or zero, one, at the edge, one past the edge, one invalid. One value from the open middle. Do not sweep the range
- Boundary values sit in unit tests. A boundary that is the contract sits in integration. Deployed tests do not tour edges
- Never add a test that asserts removed code, a removed route, flag, or config stays gone (404, absent, undefined). The build and the remaining tests prove a deletion ([delete-replaced](delete-replaced.md))
- A boundary value is an input at the edge of a decision. A seam is the public surface the test calls ([codebase-design](../engineering/codebase-design/SKILL.md))

## Realistic behavior

Test what a person and the network actually do: human happy paths, common human sad paths, and natural failures (network drop mid-request, timeouts, partial writes). Prefer those over synthetic branch tours. Behavior that is hard to exercise through the public API or UI is a smell the code is too complex: flag it for simplification. Reducing code beats adding tests.

## Coverage before simplify

Anything that simplifies, refactors, or reduces code (hotspot or complexity cleanups, branch reduction, dedupe, clean-code and refactor skills, weekly-sweep-triggered cleanups) must pin behavior first. Do not reduce just to reduce; keep behavior with minimal loss.

1. Run `shared/check-coverage.mjs <paths...>` (or `shared/check-coverage.sh`) on every file about to change. Default threshold 80% lines and branches (`--threshold`, `--lines`, `--branches`, or `.ai/coverage.json`). Exit 0 = adequate; exit 1 = thin
2. Thin coverage: the check emits a structured gap report (`--json`: targets, uncovered lines and branches, existing tests, runner convention) plus a telegraphic prompt block. The running agent (any harness) writes colocated tests from that report that pin intended behavior — read call sites, docs, and skill usage; do not only mirror the current implementation. Rerun the check. Loop until exit 0; stop after 3 tries and report remaining gaps ([loop-limits](loop-limits.md))
3. Only then simplify. Rerun the same tests after. Assertion counts before and after stay equal or rise; never weaken a test to go green

Script: vendor-neutral; no AI CLI inside it. AI loop lives in skill instructions. JS/TS/MJS: `node --test --experimental-test-coverage`. Shell and other languages: colocated `*.test.sh` / `*.test.mjs` must exist and exercise the file.

## Speed

- The budget is total wall time, and how much of that time runs at once
- Independent groups run in parallel. A group that needs an exclusive resource (one port, one database, a fixed order) stays small
- Fixture cost matches the fact. A pure decision calls the function. It does not boot an application, a server, a browser, or a database
- The test file name declares its runtime; pure logic stays in the cheapest runtime; split a file that mixes runtimes
- A Spring Boot context, a container, a browser, or a migrated database runs only when the assertion needs that process. One shared context for the cases that need it, not a context per case
- Expensive setup is a sub-group ([test-names](test-names.md)), so cheap cases do not pay for it
- Suite time has a gate: `repo/check-test-time.sh` fails when total time grows over max(5%, 2s), a file over its baseline by max(20%, 1s), or a file added in the change takes over 2s, all normalized by the machine factor (median current/baseline). Speed the test up; raise a baseline only by editing `repo/test-times.tsv` in the same change
- Slow suite or case: [speed-up](../engineering/speed-up/references/tests.md)
- Hooks (git and agent) are on the clock too: a tiny staged change must clear the budgets in `repo/install-hooks.test.sh`

## Change-aware selection

Never disable a check. Run only the suites whose declared paths the diff touches. Faster by relevance, not by turning suites off.

| Rule | Behavior |
|---|---|
| Suite map | Each suite declares the path globs it covers (consumer `.ai/suites.json`) |
| Diff select | A changed path that matches a suite turns that suite on. A suite that covers a touched path always runs |
| Fail-safe → full | Unmapped path, shared config (`.ai/**`, agent entry), lockfile or dependency manifest, CI file, or protected path → every suite |
| Default / release | Main and release builds run every suite (`select-suites --full`) |
| Pack local | This pack's paired-test activation stays `repo/activate-ai.mjs` + `repo/run-all.sh --changed`. Named consumer suites use `shared/select-suites.mjs` |

Related: when suites run (push/CI, never commit) is [commit-and-ship](commit-and-ship.md). Ceremony depth stays [fast-track](fast-track.md) / [tier-depth](tier-depth.md) (never skips deterministic checks). Path layouts: [stack-paths](stack-paths.md). Selector: `shared/select-suites.mjs` (fail-safe globs from `loadStackPaths`).

## Failing tests

- Any failing test found during work is fixed in the same session, in its own commit, whether or not this change caused it. Never ask whether to; never skip, delete, or weaken it. Report it
- A test that needs a toolchain or network skips with a named reason (`SKIP <name>: <why>`, `skip_unless_cli` in `repo/test-lib.sh`) when it is absent. It never reads the host's private registry config; a real failure still fails

## Review

Judgment in `review-tests`. A changed branch with no case, and no plan reason, is a bug. A suggestion: a deployed case outside happy, critical, and common; a unit test that only raises a coverage number; a full environment for a decision a unit test can call; wall time spent on one boot per case.
