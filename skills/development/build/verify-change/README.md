# Verify the change

Assemble proof in the pull request from pyramid tests and plan-folder scripts
already written. A person or an agent looks at that and says yes without reconstructing
the behavior from the diff. Own stage after review, before watch (PIRVW / APIRVW). Watch may start while verify runs; merge or ready-for-review still waits for verify done.
Plan and align name the top of the testing pyramid
([pyramid](references/pyramid.md)); this stage runs those rows. Binaries stay off git.

## Use as a skill

Symlink or copy this directory to the agent's skills folder, then ask it to verify the change
or to open the pull request. Alias: `/verify`. The description template is `assets/pr-body.md`.

Phase of the plan-implement-review chain: inserted after review when the run includes
watch and lacks verify (`/pirw`, `/pirvw`, `/rw`, …). `/pir` and `/apir` do not insert.
`/verify`, `apirv`, `pirv`, and watch-range aliases include verify. Not a review stage.

## What the reviewer gets

The [platter](references/platter.md): Where, Diagram, Proof (Claim, Kind, Checked, Result), and Try it (a paste-and-run block or a plan-folder `try-it.sh` the reviewer runs).

| Change | Proof |
| --- | --- |
| No runtime behavior (docs, comments, rename, formatting) | Build, and a **no behavior change** line. No screenshots or scripts |
| Build | The check command, the CI link for that commit, one green line |
| Screen, look | Before and after images |
| Screen, behavior | A short video |
| Backend | Script or command output (status, response fragment) |
| Database | A read-only query and the result |
| Pyramid row (system or api) | The test command the plan named, and its passing output |
| Anything a command can show | A script next to the plan; stdout on the PR |

Pick the rows that prove this solution. Empty kinds is a pick, not a miss.

**Try it** is one paste block (at most 15 lines) that clones the branch and runs the plan-folder
`try-it.sh`: throwaway, one-off system and API tests of this change, run for real (deployed, or local
with real services). Each check exercises behavior the diff adds or changes and prints the full request
and response, or the observed output. It never re-runs suites CI already runs (unit, vitest/jest,
`mvn test`, the repo's system-test or API-test suites); `check-evidence-dir.sh` fails a test-runner call.
Lasting regression checks belong in those suites. It still clones, builds, runs, checks, and tears down.
Numbered steps stay only for what a script cannot do.

The **Review guide** tells the reviewer where to start, where to look hard, what to skim and what
is deliberately missing. Who may merge is the repo's merge policy (`ai-risk`); proof in the
description does not change it.
