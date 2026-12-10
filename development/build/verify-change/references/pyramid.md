# Verification pyramid

Plan and align name the **top** of the testing pyramid (`system` and `api`). Those rows are ATDD: test-first from outside the app (UI, API, contracts). They verify observable behavior. Implementation under them may change; these tests should not. Unit tests and other inner workings stay with the feature implementer.

| Layer | Means | Cases | Who writes it |
| --- | --- | --- | --- |
| `system` | UI, REST, or other in-system observable | happy, critical, and/or common; few | ATDD implementer |
| `api` | Talks to the app; no external services | happy, critical, and/or common; few | ATDD implementer |
| (script rows) | Same observables, run by a person or a shell recipe | happy, critical, and/or common; few | script implementer |
| unit | Internals | — | feature implementer, never this table |

The few rows together cover happy paths, critical paths, and common paths. One row may be more than one of those. Integration tests are not rows here. Suite counts, branch coverage, boundary values, and speed: [tests](../../../../shared/tests.md).

Observable = what a person or an API caller sees: "user clicks Save and the row appears", "POST /items creates an item".

Writer `atdd` → automated ATDD at the top of the pyramid. Writer `test` → the repo-declared gate (a Vitest-proved client change, `npm run verify`). Writer `script` → plan-folder recipe. Feature implementer writes product code and inner tests only.

The heading is `## Verification`. `## Test layers` is the same section (same columns). One format.

Caps (enforced by `scripts/check-pyramid.sh`): 4 system tests, 8 api tests, 6 scripts. `test` rows count with `atdd` per layer. Skip line when there is no runtime behavior: `No runtime change: pyramid skipped.`

Triage: for each candidate check, would a deployed system or API test own this lasting behavior? Yes → an `atdd` row here (within caps); a declared test gate owns it → Writer=`test`; else → Try it B (`<plan-dir>/try-it.sh`) or C (clone + gate).

Verify runs the rows. It does not invent them. A Try it check that duplicates a system or API row moves to that row: resume the atdd implementer.
