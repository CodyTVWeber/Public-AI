# Verify platter

The PR sections a reviewer follows to say yes.

| Section | Holds |
| --- | --- |
| Where | A link to each changed place (`path:line` or a forge permalink) and the screen URL or endpoint |
| Diagram | One mermaid of the changed hop. The changed node is the one Where links. Omit when the body says no behavior change |
| Proof | UI: images and/or video of the rendered screen, **inline** in the PR body (`![alt](url)` from [`verify-change_upload-evidence.mjs`](../scripts/verify-change_upload-evidence.mjs); a screenshot of test output is not UI proof; behavior → video). Edge: the script path and its stdout. Otherwise the query, curl, or test output. Columns: Claim, Kind, Checked, Result |
| Try it | One paste block that bootstraps `<plan-dir>/try-it.sh`: proof this plan was implemented, committed in the dated plan's sibling folder (one per plan; after merge it is the record, never maintained or reused by a later MR). One-off checks of this MR only (local-only setup, a by-eye screen look, a one-time data migration, checks against this branch's build), run for real, with full output. Lasting behavior goes to deployed system and API tests, not here. Then numbered steps only for what a script cannot do (look at a screen), each with what to see: the script prints them as MANUAL STEPS (a log as evidence: also the log path, a `tail -f` command, `--logs [-f]` for the relevant records, what to look for, and what must be absent) |

**B committed script (default for anything that runs an app)**: `<plan-dir>/try-it.sh` (`scripts/plan-dir.sh <plan.md>` gives `dir`), copied from [`assets/try-it.sh`](../assets/try-it.sh). It owns the whole lifecycle from nothing: prerequisites checked up front, clone to a temp dir, checkout the PR branch (`--ref`, default baked in), build, start the app in the background with logs to a file, poll readiness with a timeout, run checks (`PASS` or `FAIL` per check, status code on fail), exit non-zero on any failure. Local or test data only. Flags: `--help`, `--ref`, `--dir`, `--no-open`, `--check`, `--stop`, `--keep` (accepted, no effect).

Lifecycle by proof kind (`MANUAL` in the template):

| Proof | try-it.sh |
| --- | --- |
| Fully automatable | Self-cleans: stops the app and removes the temp dir on exit |
| A manual step exists (by-eye screen look, manual action, a log the human triggers) | `MANUAL=1`, the default: leaves the app up (pid file and log in the kept dir), stops it only on a failed start |

When it leaves the app running it (a) navigates to the manual test page (`open` on macOS, `xdg-open` on Linux; skipped headless or with `--no-open`), (b) prints a numbered MANUAL STEPS block (what to click or type, what to see), then the confirm command `--check`, and (c) prints the `--stop` command and log path. `LOG_EVIDENCE=1` (when the manual proof is a log) adds `--logs` and the log guidance above; `check-evidence-dir.sh` then requires them. Never ends with an unexplained running server. Script implementers write it during implement when the plan's Verification names one.

**B uploaded script**: when the dated plan folder is not committed (a repo or org rule bars dated files), `try-it.sh` is not committed either. Upload it (`scripts/verify-change_upload-evidence.mjs`, `.sh` allowed) and link it in Try it: step 1 download link, step 2 `bash ~/Downloads/try-it.sh` with what to see. Same script contract as B; `check-evidence-dir.sh` does not apply, so run `--help`, `--check`, `--stop`, and the checks once yourself before posting.

**Triage** each candidate check: would a deployed system or API test own this lasting behavior? Yes → add or extend an `atdd` row in the plan pyramid (within caps) and let the atdd implementer write it. No → Try it.

| try-it.sh does | try-it.sh never |
| --- | --- |
| 1. One-off checks of this MR against the branch running for real (deployed, or local backed by real services), each printing the full request and response, or the observed output | Runs unit or component tests (vitest, jest, `pnpm`/`npm`/`yarn test`): CI runs those |
| 2. Full lifecycle: clone, build, run, check, tear down | Runs the repo's system or API suites (bare or scoped): the deployed pipeline runs those; lasting behavior is an `atdd` row |
| Checks only what no deployed system or API test should own | Replaces lasting regression tests |

The Try it paste block (at most 15 lines) bootstraps it:

```sh
d=$(mktemp -d) && git clone -q --branch feat/slug https://forge.example/org/repo.git "$d" \
  && bash "$d/docs/plans/2026/12/2026-12-03_slug/try-it.sh"
```

**A inline**: only when nothing needs building or running (a deployed TEST URL). At most 15 lines, URL and test id at the top, no secrets, no `<id>` placeholders, each check prints `PASS` or `FAIL`.

try-it.sh checks: wait for the thing checked (the page or element), not only a health URL. A write guard allows telemetry (analytics) and flags only writes to the system under test. Every plan AC observable that Try it owns has a check line named by its AC id; a missing one is a gap, not a pass.

`check-pr-body.sh` enforces B or A whenever Proof has a script, curl, query, log, or build row, and fails a localhost URL with no B bootstrap. `check-evidence-dir.sh` requires `try-it.sh` to have `--help`, `git clone`, a `trap ... EXIT`, and a readiness wait; with `MANUAL=1` also `--check`, `--stop`, `--no-open`, an `open`/`xdg-open` step, a `MANUAL STEPS` block (`LOG_EVIDENCE=1`: also `--logs`, `tail -f`, the log path, look-for and must-be-absent lines), and no `REPLACE:` placeholder. It fails it on a unit runner (`vitest`, `jest`, `pnpm`/`npm`/`yarn [run] test`) or an unscoped `mvn ... test|verify`, `gradle test`, `go test`, or `pytest`. Scoped means `-Dtest=`, `-Dit.test=`, `--tests`, `-run`, `-k`, or a test path; a scoped one-off is fine only when no pyramid row already covers it. `check-pr-body.sh` also fails Proof output with a `FAIL` line, `N FAIL` (N above 0), or non-zero exit. In a stacked MR, `try-it.sh` asserts only this MR's state, never a removal or change a later MR in the stack makes. Docs-only and screen-only bodies are exempt.

**Checked** is the command, script, or action that ran. **Result** is pass or fail plus the output the reviewer can see.

Docs-only: **Where**, and a Proof row that says no behavior change. No diagram and no invented media or scripts.