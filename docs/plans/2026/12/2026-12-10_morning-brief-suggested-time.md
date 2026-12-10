# Morning brief suggested time

Date: 2026-12-10
**Branch:** `cursor/morning-brief-suggested-time-fdc1`
**Status:** implemented

## Context

Align skipped: `assess.sh` size medium, vagueness low, `suggest_align` false. Host cannot wait. The task names the enum, fill order, plain renderer, docs, sample output, and the listed checks.

Read from: `origin/main` (styled renderer landed as `06180b9`).

User: ready-for-review PR against `main`; do not push `main`; do not merge. Merge `origin/main` into the branch. Render the label in the styled renderer too.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Suggested item | A to-do on the brief list (not hire-out, not held) | A calendar strip chip on the styled page |
| Suggested time | When in the day the item is meant to happen | `day` / `day_tag` (which calendar day) |
| Plain renderer | Default Helvetica list in `render.mjs` | Styled reportlab vendor |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Field | `todos[].suggested_time` | Reuse `day` / `day_tag` (calendar day, not time of day) |
| Enum | `morning`, `midday`, `afternoon`, `evening`, `anytime` | Free text; clock times |
| Fill order | explicit `suggested_time`, else hour of `due` / `due_time`, else a tag equal to an enum value (case-insensitive), else `anytime` | Tag before due; invent a second field |
| Due hour | 05–10 morning, 11–13 midday, 14–16 afternoon, 17–21 evening; other hours and date-only values skip due | Map every hour; treat a date as a time |
| Where filled | `todos.mjs` `suggestedTime` / `fillSuggestedTimes`; `brief.mjs` applies after rest-day and on `--model` | Fill only in one renderer; mutate adapter rows in place |
| Where rendered | `render.mjs` `formatTodo`: `- <suggested_time> <text>`; styled `draw_item` chip | A second list heading |
| Docs | `SKILL.md` Todo contract plus a fill table; `model.mjs` validates the enum | A parallel schema file |

## Why this approach

The brief model is the object `brief.mjs` `loadJob` returns. Suggested items are that `todos` list. `day` and `day_tag` name a calendar day; they do not say morning versus evening. One enum field, filled from source data the adapter already has, printed by both renderers.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| suggested-time | Field, fill, both renderers, docs, sample, tests | app ~120, support ~80, docs ~80 | none | `life/morning-brief/todos.mjs`, `brief.mjs`, `render.mjs`, `model.mjs`, `vendor/styled-pdf`, `SKILL.md`, fixtures, `scripts/tests/` |

## Concrete steps

1. `suggestedTime(todo)` / `withSuggestedTimes(todos)` in `todos.mjs`. Invalid explicit values fall through. Date-only `due` is not an hour.
2. `loadJob` / `fillSuggestedTimes` sets `todos[].suggested_time` after rest-day and on `--model`.
3. Plain `formatTodo` prints `- <suggested_time> <text>`. Styled `draw_item` prints a chip. Missing field prints `anytime`.
4. Document the field and fill order in `SKILL.md`. `model.mjs` validates the enum.
5. Fixture: garden tag `morning`; invoice stays default `anytime`. Styled fixture sets explicit values. Commit `fixtures/sample-brief.txt` and refresh `fixtures/proof/` when styled pixels change.
6. `vendor/styled-pdf` maps `suggested_time` onto `Item` and draws the chip.

## Risks

- Adapter `due` as a date string must not become a fake hour
- Styled chips on every suggested item shift the proof pixels vs the pre-label sample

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
| AC-1 | Each suggested item has `suggested_time` in the enum | `withSuggestedTimes` on the brief model | this task |
| AC-2 | Fill from explicit field, else due time, else tag, else `anytime` | `suggestedTime` fill order | this task |
| AC-3 | Both renderers print the value next to each suggested item | `render.mjs` `formatTodo`; styled `draw_item` chip | this task |
| AC-4 | Field is documented on the Todo / model contract | `SKILL.md` | this task |
| AC-5 | Tests and fixtures updated; sample output shows the label | `sample-brief.txt`, tests | this task |
| AC-6 | Ready-for-review PR against `main`; never push `main`; never merge | this branch | this task |
| AC-7 | Listed repo checks pass; CI green | this PR Build | this task |
| AC-8 | Styled renderer prints the label; proof fixtures refreshed if output changes | `vendor/styled-pdf`; `fixtures/proof/` | this task |
| AC-9 | No private facts, secrets, or check exemptions | privacy `--strict`; no allowlist edits | this task |

## Monitoring plan

No deployed product in this repo: monitoring skipped.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-3, AC-5 | `brief.mjs --source fixture --no-print` PDF contains each To-dos line from `fixtures/sample-brief.txt` | atdd |
| system | happy | AC-3, AC-8 | styled `--model` PDF contains each enum label | atdd |
| api | happy | AC-1, AC-2 | `withSuggestedTimes` on explicit, due, tag, and empty sources returns the enum in fill order | atdd |
| api | common | AC-4 | `SKILL.md` names `suggested_time` and the five enum values | script |

## Out of scope

- Consumer adapters
- Scores, hire-out, held, `day` / `day_tag`
- Push to `main`, merge, force-push
