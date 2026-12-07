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

Writer `atdd` → automated ATDD at the top of the pyramid. Writer `script` → plan-folder recipe. Feature implementer writes product code and unit tests only.

Caps (enforced by `scripts/check-pyramid.sh`): 4 system tests, 8 api tests, 6 scripts. Skip line when there is no runtime behavior: `No runtime change: pyramid skipped.`

Triage: for each candidate check, would a deployed system or API test own this lasting behavior? Yes → an `atdd` row here (within caps); no → the Try it script (`<plan-dir>/try-it.sh`, one per dated plan: a one-off record that this plan was implemented, not reused by later MRs).

Verify runs the rows. It does not invent them. A Try it check that duplicates a system or API row moves to that row: resume the atdd implementer.
