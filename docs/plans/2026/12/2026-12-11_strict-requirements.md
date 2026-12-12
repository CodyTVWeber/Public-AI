# Strict requirements

Date: 2026-12-11
**Branch:** `cursor/strict-requirements-fed3`
**Status:** implemented

## Context

A numbered set of requirements persists as sidecar data next to the plan, gets one test per id before product code, and verify reports each id with `file:line`. Scan, map, and review stay in [criteria-list](../../../../shared/criteria-list.md). Honesty stays in [tests](../../../../shared/tests.md).

- C-1: sidecar next to the plan in the same commit
- C-2: one test per id before product code; names map to ids
- C-3: verify reports pass/fail per id with test and requirement `file:line`
- C-4: a failing test stays a fail; never skip, delete, or weaken it

Read from: `origin/main`. Align skipped: host cannot wait.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule home | `shared/strict-requirements.md` | Fold into criteria-list (scan/review is a different change reason); verify-change/references only (write-plan and tdd would miss a floor) |
| Sidecar | JSON next to the plan | YAML; mix into plan-folder `kinds.json` |
| Checker | `verify-change_check-requirements.sh` | Grow `write-plan_check-criteria.sh` (pass/fail is verify-time) |
| Honesty | Link [tests](../../../../shared/tests.md) | Copy the fail-stays-fail rule |

## Why this approach

criteria-list already maps incoming items. This pattern is TDD plus verify: data, tests first, per-id report.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rule | One floor plus pointers | docs | none | `shared/strict-requirements.md`, `AGENTS.md`, copies |
| checker | Map ids to tests; `--run` pass/fail | support | rule | `verify-change/scripts/verify-change_check-requirements.sh` |
| skills | Links from plan, tdd, implement, review, verify, check-work | docs | rule | write-plan, tdd, implement, review, verify-change, check-work, PIR |

## Concrete steps

1. Rule, schema, copies `--fix`, AGENTS and shared README, file-naming exemption.
2. Checker plus fixture tests whose case names contain `C-1`…`C-4`.
3. Pointers in write-plan, tdd, implement, review, verify-change, check-work, PIR. No explainer-doc skill.

## Criteria

| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| C-1 | Commit each requirement as structured data alongside the plan files, in the same commit | sidecar + `missing-sidecar` | this task |
| C-2 | Write one test per requirement before product code; test names map to requirement ids | tdd; `--pending` / `id-not-in-test` | this task |
| C-3 | Verify runs the suite and reports pass/fail per requirement with test and requirement `file:line` | checker `--run` | this task |
| C-4 | Report a failing test honestly; never weaken, skip, or delete a test to force a pass | `--run` fail stays fail; [tests](../../../../shared/tests.md) | this task |

## Risks

- TDD "one slice" vs all tests first: sidecar writes every mapped test red, then the loop greens one at a time
- Dated criteria-coverage plan said not to add a parallel scan rule; this file is TDD/verify, not a second scanner

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- Explainer-doc skill
- Folding scan/map/review into this rule
- YAML sidecar
