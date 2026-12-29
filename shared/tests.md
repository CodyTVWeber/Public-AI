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
| Integration | Medium | One contract a unit test faked (database, HTTP, queue) |
| Unit | Many, not too many | Branches of one behavior, and its boundary values |

- Happy: success. Critical: failure is severe (auth, money, data loss, irreversible). Common: the path callers hit most. One case may be two of these
- Those few deployed cases cover all three. A common path that is already the happy case is not a second test. Common is not a reason to pass the cap
- Integration does not replay the unit list on a real collaborator
- Unit: one case per changed branch, plus the boundary values that select it. Stop when another case fails only when a kept case also fails
- UI content that barely changes with input (copy, structure, classes, colors): one snapshot test of the small component, not an assertion per item. Cheap and covers the whole render. Behavior and branches keep explicit assertions

## Coverage

- Branch coverage is the bar on changed behavior. Line coverage follows it. Neither is a percentage gate
- A covered line with an uncovered branch is a miss. A line no branch reads is not a reason to add a test
- Every branch the diff adds or edits has a case, or the plan says why that branch cannot fire
- Boundary values of each input that selects a branch: empty or zero, one, at the edge, one past the edge, one invalid. One value from the open middle. Do not sweep the range
- Boundary values sit in unit tests. A boundary that is the contract sits in integration. Deployed tests do not tour edges
- Never add a test that asserts removed code, a removed route, flag, or config stays gone (404, absent, undefined). The build and the remaining tests prove a deletion ([delete-replaced](delete-replaced.md))
- A boundary value is an input at the edge of a decision. A seam is the public surface the test calls ([codebase-design](../engineering/codebase-design/SKILL.md))

## Speed

- The budget is total wall time, and how much of that time runs at once
- Independent groups run in parallel. A group that needs an exclusive resource (one port, one database, a fixed order) stays small
- Fixture cost matches the fact. A pure decision calls the function. It does not boot an application, a server, a browser, or a database
- A Spring Boot context, a container, a browser, or a migrated database runs only when the assertion needs that process. One shared context for the cases that need it, not a context per case
- Expensive setup is a sub-group ([test-names](test-names.md)), so cheap cases do not pay for it
- Suite time has a gate: `repo/check-test-time.sh` fails when total time grows over max(5%, 2s), a file over its baseline by max(20%, 1s), or a new file takes over 2s, all normalized by the machine factor (median current/baseline). Speed the test up; raise a baseline only by editing `repo/test-times.tsv` in the same change
- Slow suite or case: [speed-up](../engineering/speed-up/references/tests.md)
- Hooks (git and agent) are on the clock too: a tiny staged change must clear the budgets in `repo/install-hooks.test.sh`

## Failing tests

- Any failing test found during work is fixed in the same session, in its own commit, whether or not this change caused it. Never ask whether to; never skip, delete, or weaken it. Report it
- A test that needs a toolchain or network skips with a named reason (`SKIP <name>: <why>`, `skip_unless_cli` in `repo/test-lib.sh`) when it is absent. It never reads the host's private registry config; a real failure still fails

## Review

Judgment in `review-tests`. A changed branch with no case, and no plan reason, is a bug. A suggestion: a deployed case outside happy, critical, and common; a unit test that only raises a coverage number; a full environment for a decision a unit test can call; wall time spent on one boot per case.
