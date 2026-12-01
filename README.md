# Public AI

You bring an idea. The line carries it to production.

## Start here

> [!TIP]
> Say **`/idea-to-production`** and the idea.
>
> That name spells the whole range: from the idea to production.

`/idea-to-prod` is the short form of the same range.

| You want | Say |
| --- | --- |
| Nothing on the line yet, and you want it working | `/build` |
| A run that ends with something shipped | `/deliver` |
| This run to move one station forward | `/advance` |

Unsure which skill? **[`/start-here`](skills/start-here/SKILL.md)** 🧭 is the explainer for how to interact with this repo.

## The line

Each station is a skill. A script passes or fails the check. The agent judges only what a script cannot. The seven run in order as one factory.

<p align="center">
  <img src="the-line.svg" alt="Factory line of seven skills: Align, Plan, Implement, Review, Verify, Watch, Monitor. A failing check is a fix round back to Implement. Stations do not skip." width="100%" />
</p>

A fail is a fix round back to Implement, not a skip. Review is read-only. Verify puts proof on the pull request. Watch never merges. Monitor is read-only after deploy.

Station manuals and every other name: [skills/CATALOG.md](skills/CATALOG.md).

## On a machine

| Goal | Do |
| --- | --- |
| Rules on your own machine | [AI-setup](AI-setup/README.md) |
| This line in another npm repo | `npm i -D public-ai-sync`, then [wire the consumer](packages/public-ai-sync/README.md#wire-a-consumer) |
| Tracked copies / local profile / no npm | `skills/repo/setup-repo/scripts/detect-repo.sh <repo>`, then `bootstrap.sh <repo>` |

Operator manual: [AGENTS.md](AGENTS.md). Rules: [rules/](rules/README.md).

## How to use the skills

Type the example, or say it in plain words. Each skill ends with the artifact named in the last column. Full list: [skills/README.md](skills/README.md), [skills/CATALOG.md](skills/CATALOG.md).

### Entry points

Pick a range; the stations below run inside it.

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| `/idea-to-production`: the idea should ride the whole line | `/idea-to-production add CSV export to the reports page` | You give the idea. The AI runs Align through Watch in order; a failed check is a fix round back to Implement | A watched pull request; Watch never merges |
| `/build`: nothing on the line yet, you want it working | `/build a CSV export for reports` | You name the work. The AI takes it from nothing to working | Working change |
| `/deliver`: the run must end shipped | `/deliver the CSV export` | You name the work. The AI carries the run through to shipped | Something shipped |
| `/advance`: move this run one station forward | `/advance` | The AI moves the current run one station forward | One more station done |
| [`start-here`](skills/start-here/SKILL.md): unsure which skill | `/start-here fix a flaky checkout test` | You describe the task. The AI routes it | One named skill to run |

### The line, one station at a time

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`align`](skills/development/plan/align/SKILL.md): work is vague or large | `/align add CSV export to the reports page` | The AI restates the work and asks up to 4 questions, then stops. You answer and confirm; it writes the docs and reads them back; you say yes | `docs/align/<topic>/` with `alignment.md` (`Aligned: yes`), `spec.md`, `adr/`, `glossary.md`; never committed |
| [`write-plan`](skills/development/plan/write-plan/SKILL.md) (`/plan`): work is agreed, record it | `/write-plan CSV export for reports` | The AI branches from fresh `origin/main`, writes the plan, commits, pushes | `docs/plans/YYYY/MM/YYYY-MM-DD_<topic>.md` and one draft PR |
| [`implement`](skills/development/build/implement/SKILL.md): a plan exists, code is next | `/implement docs/plans/2026/12/2026-12-01_csv-export.md` | The AI spawns workers; they edit, test, commit, push | Code and tests on the plan's branch, one PR |
| [`review`](skills/development/review/review/SKILL.md): the diff needs a verdict | `/review 42 docs/plans/2026/12/2026-12-01_csv-export.md` | The AI picks the review stages the diff needs, runs them read-only, then the regression gate | Verdict (approve or fix required), stages run, findings table, regression status |
| [`verify`](skills/development/build/verify-change/SKILL.md): put proof on the PR | `/verify 42` | The AI runs the plan's system and api checks and scripts, then fills the PR description | PR description led by Proof, with Try it and a Review guide |
| [`watch`](skills/development/ship/watch/SKILL.md): PR is open, wait for green | `/watch 42` | The AI polls the PR, retries flakes, fixes real CI failures, reports review threads | Report: PR URL, pipeline state, unresolved threads, fix rounds. Never merges |
| [`monitor`](skills/development/ship/monitor/SKILL.md): change is deployed to PROD | `/monitor window=2h cadence=10m plan=docs/plans/2026/12/2026-12-01_csv-export.md` | The AI checks the plan's signals each tick, read-only, and asks before any action | Dated log under `docs/monitor/` and a verdict: healthy, degraded, or unknown |

### Other groups

One well-known skill from each group.

| Skill and when | Example | How it runs | You end with |
| --- | --- | --- | --- |
| [`tdd`](skills/engineering/tdd/SKILL.md) (engineering): behavior change that needs tests | `/tdd docs/plans/2026/12/2026-12-01_csv-export.md` | The AI lists the seams, then loops: one failing test, the least code that passes | Tests at the plan's seams, each seen failing first |
| [`explain-code`](skills/understand/explain-code/SKILL.md) (understand): a bug that must be seen | `/explain-code the stale-snapshot rollback in the task queue` | The AI re-verifies the bug against the source, pins real numbers, builds a before/after simulation | Self-contained animated HTML saved next to the plan doc |
| [`email-style`](skills/writing/email-style/SKILL.md) (writing): outbound email in a plain voice | `/email-style reply to the vendor about the renewal date` | The AI drafts a nested outline; you review | A `draft-<topic>.md` file. Never sent |
| [`presentation`](skills/writing/presentation/SKILL.md) (writing): a deck or talk | `Make a deck about the new onboarding flow` | The AI proposes slide headlines; you confirm; it builds from the template | Single-file HTML deck, `./presentations/<deck>/<deck>.html` by default |
| [`setup-repo`](skills/repo/setup-repo/SKILL.md) (repo): guardrails for a repo | `/setup-repo ~/code/my-repo` | The AI detects the repo, prints a plan that writes nothing, applies on your yes, then verifies | Hooks, rules, and skill links per profile; verify result; nothing committed for you |
| [`weekend-list`](skills/life/weekend-list/SKILL.md) (life): a paper plan for the weekend | `Build me a printable weekend checklist` | The AI buckets items into Carryover, Weekend, Weekday prep and checks the sheet | One US Letter checklist, no URLs. Printed only when you ask |
| [`context-reuse`](skills/experimental/context-reuse/README.md) (experimental): carry state across sessions | `Continue from prior sessions` | Install by hand. The AI reads `STATE.md` and 1 to 2 summaries, not transcripts | Updated `STATE.md` and a dated `summaries/YYYY-MM-DD-<slug>.md` |

## Commands

The stations, one at a time:

- `/align` (A) — agree the work with the human
- `/ticket` (T) — file the ticket when none exists
- `/plan` (P) — write it down
- `/implement` (I) — make it work
- `/review` (R) — check it against the plan
- `/verify` (V) — prove it on the pull request
- `/watch` (W) — wait for a green pipeline
- `/monitor` (M) — watch the deploy

String the letters to run a range. `/apirvw` is A through W. `/apirwm` adds Monitor. `/atpirw` adds Ticket after Align.

[![License: MIT](https://img.shields.io/badge/license-MIT-2F9E8F)](LICENSE)
