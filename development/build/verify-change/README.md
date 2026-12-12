# Verify the change

Assemble proof in the pull request from pyramid tests and plan-folder scripts
already written. A person or an agent looks at that and says yes without reconstructing
the behavior from the diff. Own stage after review, before watch (PIRVW / APIRVW). Watch may start while verify runs; merge or ready-for-review still waits for verify done.
Plan and align name the top of the testing pyramid
([pyramid](references/pyramid.md)); this stage runs those rows. Binaries stay off the product branch; upload them ([inline-media](references/inline-media.md)).

## Use as a skill

Symlink or copy this directory to the agent's skills folder, then ask it to verify the change
or to open the pull request. Alias: `/verify`. The description template is `assets/pr-body.md`.

Phase when a letter chain names `verify`, or when plan-implement-review-watch
reaches this stage. There, `pir-args` inserts it after review when `phases=`
includes watch and lacks verify. Not a review stage.

## What the reviewer gets

The [platter](references/platter.md): Where, Diagram, Proof (Claim, Kind, Checked, Result), and Try it (B plan-folder `try-it.sh`, C declared gate, or A deployed URL).

| Change | Proof |
| --- | --- |
| No runtime behavior (docs, comments, rename, formatting) | Build, and a **no behavior change** line. No screenshots or scripts |
| Build | The check command, the CI link for that commit, one green line |
| Screen, look | Before and after images, inline in the body |
| Screen, behavior | A short video, inline in the body |
| Backend | Script or command output (status, response fragment) |
| Database | A read-only query and the result |
| Pyramid row (system or api) | The test command the plan named, and its passing output |
| Anything a command can show | A script next to the plan; stdout on the PR |

Pick the rows that prove this solution. Empty kinds is a pick, not a miss.

**Try it** is one paste block (at most 15 lines) that clones the branch and runs B (`try-it.sh`) or C
(the declared gate, e.g. `npm run verify`). B is one-off checks of this MR only (local-only
setup, a by-eye look, a one-time data migration, checks against this branch's build), run for real, each
printing the full request and response or observed output. Lasting behavior goes to deployed system and
API tests (an `atdd` row), not here. C is the proof when the repo declares a test gate;
`try-it.sh` still must not invoke a unit runner. `check-evidence-dir.sh` fails those in B. B clones, builds, runs, and checks; fully automatable proof tears down, a manual step leaves the app
running, opens the page, and prints MANUAL STEPS with `--check` and `--stop`.
Numbered steps stay only for what a script cannot do.

App repos add [`.ai/verify.json`](references/verify-change_repo-declaration.md). Public-AI omits it.

The **Review guide** tells the reviewer where to start, where to look hard, what to skim and what
is deliberately missing. Who may merge is `merge-policy.sh` (path from `.ai/verify.json` or
`docs/rules/ai-merge-policy.md`); proof in the description does not change it.
