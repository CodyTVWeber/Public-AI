# Verify platter

The PR sections a reviewer follows to say yes.

| Section | Holds |
| --- | --- |
| Where | A link to each changed place (`path:line` or a forge permalink) and the screen URL or endpoint |
| Diagram | One mermaid of the changed hop. The changed node is the one Where links. Omit when the body says no behavior change |
| Proof | UI: images and/or video of the rendered screen, embedded in the PR body (a screenshot of test output is not UI proof; behavior → video). Edge: the script path and its stdout. Otherwise the query, curl, or test output. Columns: Claim, Kind, Checked, Result |
| Try it | One paste block that bootstraps `<plan-dir>/try-it.sh`: throwaway system and API tests of this change, run for real, with full output, plus the system and API tests that cover the change. Then numbered steps only for what a script cannot do (look at a screen), each with what to see |

**B committed script (default for anything that runs an app)**: `<plan-dir>/try-it.sh` (`scripts/plan-dir.sh <plan.md>` gives `dir`), copied from [`assets/try-it.sh`](../assets/try-it.sh). It owns the whole lifecycle from nothing: prerequisites checked up front, clone to a temp dir, checkout the PR branch (`--ref`, default baked in), build, start the app in the background with logs to a file, poll readiness with a timeout, run checks (`PASS` or `FAIL` per check, status code on fail), stop only the app it started (`trap ... EXIT`), exit non-zero on any failure. Flags: `--help`, `--ref`, `--keep` (leave app running; prints the URL to open), `--dir`. Local or test data only. Script implementers write it during implement when the plan's Verification names one.

| try-it.sh does | try-it.sh never |
| --- | --- |
| 1. Throwaway, one-off system and API checks of this change against the branch running for real (deployed, or local backed by real services). Each exercises behavior the diff adds or changes (a new endpoint's request and response, a new page state after a click) and prints the full request and response, or the observed output | Runs unit or component tests (vitest, jest, `pnpm`/`npm`/`yarn test`): CI runs those |
| 2. The repo's system and API tests that cover the change (the ones the diff adds or touches), scoped to them, run against the branch's local or deployed instance, full output shown | Runs a whole suite unscoped (bare `mvn verify`, `gradle test`, `go test ./...`, `pytest`) |
| Full lifecycle: clone, build, run, check, tear down | Replaces lasting regression tests; those belong in the suites |

The Try it paste block (at most 15 lines) bootstraps it:

```sh
d=$(mktemp -d) && git clone -q --branch feat/slug https://forge.example/org/repo.git "$d" \
  && bash "$d/docs/plans/2026/12/2026-12-03_slug/try-it.sh"
```

**A inline**: only when nothing needs building or running (a deployed TEST URL). At most 15 lines, URL and test id at the top, no secrets, no `<id>` placeholders, each check prints `PASS` or `FAIL`.

`check-pr-body.sh` enforces B or A whenever Proof has a script, curl, query, log, or build row, and fails a localhost URL with no B bootstrap. `check-evidence-dir.sh` requires `try-it.sh` to have `--help`, `--keep`, `git clone`, a `trap ... EXIT`, and a readiness wait, and fails it on a unit runner (`vitest`, `jest`, `pnpm`/`npm`/`yarn [run] test`) or an unscoped `mvn ... test|verify`, `gradle test`, `go test`, or `pytest`. Scoped means `-Dtest=`, `-Dit.test=`, `--tests`, `-run`, `-k`, or a test path, ideally with `-pl <system or api test module>`. Docs-only and screen-only bodies are exempt.

**Checked** is the command, script, or action that ran. **Result** is pass or fail plus the output the reviewer can see.

Docs-only: **Where**, and a Proof row that says no behavior change. No diagram and no invented media or scripts.