---
name: review-tests
description: Review the tests of a diff: coverage of changed behavior, assertion quality, and tests that pin nothing. Use when review's stages.sh turns it on (code or tests changed), or alone for "review the tests".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-tests

One stage of [review](../review/review.md). Findings: format per [review](../review/review.md) (severity bug · suggestion · nit, stage id, `file:line`, description, fix). Read-only. Never edit code.

## Check

- Each changed behavior has a test. Code changed with no test files = bug unless plan says why
- Numbered sidecar: each id has a test whose cited line contains that id ([strict-requirements](../../../shared/strict-requirements.md)). Empty `test` after implement = bug
- Load `tdd` when that skill is installed. A test on a private collaborator, or an expected value copied from the implementation, is a bug
- Assert what happens, not that code ran. Whole-object assertions over field-by-field
- No test for a case that cannot occur (removed feature, impossible state). Removing a feature deletes its tests; a new test that pins a removed route, flag, or config as absent = bug ([tests](../../../shared/tests.md))
- Production code whose only callers are tests (export, flag, param, branch, test-only hook) = **DEAD (prod-unreachable)**: migrate into the test tree as a helper or fixture ([dead-code](../../../shared/dead-code.md))
- Unhappy paths named by review-non-happy-logic covered
- Styling-only change: snapshot diffs are class-string or structure only
- Tests not grouped by the thing under test, or case names repeating the group name = suggestion ([test-names](../../../shared/test-names.md))
- A changed branch with no case, and no plan reason, is a bug. A deployed case outside happy, critical, and common; a unit test that only raises a coverage number; booting an app, server, browser, or database for a decision a unit test can call = suggestion ([tests](../../../shared/tests.md))
- Slow test (bash or other): per-case sleeps, a fixture rebuilt per case, serial independent groups, repeated spawns for one fact; baseline raised in `repo/test-times.tsv` with no reason = suggestion ([tests](../../../shared/tests.md); fixes: [speed-up](../../../engineering/speed-up/references/tests.md))
- Deterministic: no sleeps, real clocks, network, ordering luck. Small factories over shared god setup
- A test that quotes one migration file does not prove database behavior; ask for a query after every migration. A path built without a filename literal is still that bug

## Not here

Production logic → review-logic.
