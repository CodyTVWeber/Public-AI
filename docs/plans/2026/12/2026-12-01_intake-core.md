# Intake core

Date: 2026-12-01
**Branch:** `cursor/intake-core-8bb9`
**Status:** implemented

## Context

Read from: `origin/main` `17d220fed9df75375f292fe75b5c91f87ed7a96f`.

[intake-logs](../../../../skills/development/intake/intake-logs/SKILL.md) admits one NDJSON error pattern. [The log-error plan](2026-12-01_log-error-intake.md) is that slice. This plan is the layer in front of [align](../../../../skills/development/plan/align/SKILL.md).

Align skipped: the user named the core, the route, the issue fields, the dated file, and the greenfield mock.

## Terms

| Term | Meaning |
| --- | --- |
| Signal | One JSON object a sub-intake prints. The common representation |
| Issue | One dated markdown file with the bug-report fields filled |
| Recreate | The agent rebuilds the scenario and sets `possible` or `needs-context` |
| Greenfield | No product surface exists yet. `kind` `feature`, or the signal says `greenfield` |
| Mock | `index.html`, `app.css`, `app.js` for that one surface |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Shape | One core, many sub-intakes | One skill per source that routes on its own |
| Align | Skip when recreate is `possible` and every bug-report field is filled | Always align. Always skip |
| Issue file | `docs/intake/YYYY-MM-DD-<source>-<slug>.md`, one issue, never edited | A living ticket file |
| Greenfield | Write the three-file mock before route | A mock only when a person asks. A picture of the whole product |
| Who launches | The core skill spawns `plan` or `align`. Scripts print the route | The log script spawning the factory |

## Why this approach

A sub-intake only knows its source. The core owns the issue shape, the recreate, the mock, and the route. Plan runs when the issue can stand alone. Align runs when a field is empty or the scenario cannot be rebuilt. A greenfield issue carries a small mock of the one surface under discussion so align and plan look at that, not a sketch of the rest of the product.

## Concrete steps

1. `skills/development/intake/SKILL.md` (`intake`). Steps: check the signal, write the dated issue, recreate, mock when greenfield, route. Under 60 lines.
2. `skills/development/intake/references/sub-intake.md`. The signal fields and the source table. Sub-intakes print one JSON object per admitted item and nothing when they drop a line.
3. `skills/development/intake/scripts/lib/signal.mjs`. Sources `logs`, `bug-form`, `feature-form`, `ci`, `vuln`, `perf`, `replay`. Kinds `bug`, `feature`. One `signal()` object. One `problems()` list.
4. `scripts/check-signal.mjs`. Exit 0 when `problems()` is empty, 1 when it is not, 2 on bad args.
5. `scripts/write-issue.mjs`. Writes the dated file from a signal. Headings: Source, Expected behavior, Actual behavior, Desired behavior, Steps to reproduce, Should happen, Did happen, How it occurred, Recreate, Gaps. Does not overwrite.
6. `scripts/route-issue.mjs`. Prints `{route:"plan", flow:"plan-implement-review", phases:["plan","implement","review"]}` when Recreate is `possible`, Gaps is `none`, and Expected, Actual, Desired, Should happen, and Did happen are non-empty. Otherwise `{route:"align", flow:"align"}`. `greenfield: yes` and a failing mock → exit 3, `{route:"blocked"}`.
7. `scripts/check-mock.mjs` and `assets/mock/` (`index.html`, `app.css`, `app.js`). The directory holds those three files only. The HTML links `app.css` and `app.js` and has no `<style` block. Each file is at most 80 lines. The page is one surface.
8. `intake-logs` prints a signal (`source` `logs`, `kind` `bug`, `actual` the message). A non-matching line prints nothing. It does not route.
9. `intake-bugs` and `intake-ci` are the other two built sub-intakes. A bug form needs `title` and `actual`. A check is admitted when `conclusion` is `failure`.
10. Catalog class `experimental` for `intake`, `intake-bugs`, `intake-ci`, `intake-logs`. One skills-tree bullet: sub-intakes feed `intake`; `intake` feeds `align` or `plan`.

## Acceptance criteria

- AC-1: A matching log line yields a signal `check-signal.mjs` accepts
- AC-2: A non-matching log line yields no stdout and no files
- AC-3: An issue with every bug-report field filled and Recreate `possible` routes to `plan`
- AC-4: An issue missing Desired behavior routes to `align`
- AC-5: A greenfield directory with `index.html`, `app.css`, and `app.js` passes `check-mock.mjs`
- AC-6: A greenfield issue whose mock is missing `app.js` does not route to `plan`

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | Running `intake-log.mjs` on an error line whose message contains `unhandled` prints a signal that `check-signal.mjs` accepts | script |
| system | critical | AC-2 | Running `intake-log.mjs` on a line that fails the pattern prints nothing and writes nothing | script |
| api | happy | AC-3 | `route-issue.mjs` on a complete issue with Recreate `possible` prints route `plan` | script |
| api | critical | AC-4 | `route-issue.mjs` on an issue with an empty Desired behavior prints route `align` | script |
| system | happy | AC-5 | `check-mock.mjs` on a directory of `index.html`, `app.css`, and `app.js` exits 0 | script |
| system | critical | AC-6 | `route-issue.mjs` on a greenfield issue whose folder has no `app.js` exits 3 and does not print route `plan` | script |

## Monitoring plan

No runtime change: monitoring skipped.

## Out of scope

- Scripts for `feature-form`, `vuln`, `perf`, and `replay` (the contract names them)
- Polling, subscriptions, and a tracker post
- A script that launches an agent
- A mock of any surface the issue does not name
