# Criteria list

Date: 2026-12-09
**Branch:** `cursor/criteria-list-rule-7823`
**Status:** implemented

## Context

Work that arrives with a list of criteria (contract terms, RFP requirements, client asks, acceptance criteria) must map every item in the plan and prove each one at review. A large list raises the PIR round cap. Numbers live in one script the others read.

Align skipped: host cannot wait. Task names the table, the review citation, the round cap, the threshold, and the files to update.

Read from: `origin/main` `f3dc8700df6e30ba17f5cfec34cf0624dc76ed64`.

User: ready-for-review PR; do not push `main`; do not merge.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule | `shared/criteria-list.md`; always-on floor | Skill-only (reviewers who skip PIR miss it) |
| Numbers | `plan-implement-review_defaults.sh` | Copy 3 / 5 / 7 into skills |
| Plan table | `write-plan_check-criteria.sh` | Fold into `check-pyramid.sh` (different columns) |
| Review evidence | `review_check-criteria.sh`; unmet or missing Id is blocking | AI-only checklist |
| Round raise | `pir-args.sh criteria-count=N`; after plan, table count if `max-rounds=` absent | Always 5; guess from prose |

## Why this approach

check-pyramid maps `AC-n` to test observables. This table maps each incoming item to a planned change. Review cites `file:line` per Id. Scripts own shape, counts, and citation presence. AI judges fulfillment.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| defaults | One source for round counts and the large-list threshold | support ~80 | none | `development/chains/plan-implement-review/scripts/plan-implement-review_defaults.sh` |
| checks | Plan table and review evidence scripts | support ~150 | defaults | `development/plan/write-plan/scripts/write-plan_check-criteria.sh`, `development/review/review/scripts/review_check-criteria.sh` |
| rule-skills | Rule, AGENTS, skills, wiring | docs ~120, support ~80 | defaults, checks | `shared/criteria-list.md`, `AGENTS.md`, write-plan / review / PIR skills, `pir-args.sh`, `verdict.sh`, `pir-state.sh` |

## Concrete steps

1. `plan-implement-review_defaults.sh`: `max_rounds`, `max_rounds_large`, `criteria_large`, `max_verify_rounds`. `--max-rounds --count N` picks the cap.
2. `pir-args.sh`, `verdict.sh`, `pir-state.sh`, `run-implementer.sh` read that script. `criteria-count=N`; explicit `max-rounds=` wins.
3. `write-plan_check-criteria.sh`: Criteria table or skip line; cover `AC-n`; print count and cap.
4. `review_check-criteria.sh`: each Id, Result `met`\|`unmet`, Evidence `file:line`. Missing or unmet → exit 1.
5. Rule + AGENTS + shared README. write-plan §1d, review-plan, review-logic, review verdict, PIR round budget. `check-copies.sh --fix`.
6. Tests for defaults, pir-args, verdict, both check scripts.

## Criteria

| Id | Criterion | Change |
| --- | --- | --- |
| C-1 | write-plan maps every criterion in a Criteria table | write-plan §1d; `write-plan_check-criteria.sh` |
| C-2 | Reviewer checks each item one by one with `file:line`; missing or unmet is blocking | review-plan; review-logic; `review_check-criteria.sh`; review §3 |
| C-3 | PIR raises max rounds from the default cap to the large cap when the list is large; threshold is 7 or more; one source | `plan-implement-review_defaults.sh`; pir-args `criteria-count=`; PIR skill |
| C-4 | Update plan-implement-review, write-plan, review, and the review stage that owns verdicts | those skill docs; review-plan; review-logic |
| C-5 | Update pir-args and verdict defaults; add or update tests | `pir-args.sh`, `verdict.sh`, paired tests |
| C-6 | DRY scan; facts in one source; rules in AGENTS.md or shared/; vendor files redirect; scripts decide mechanical checks; docs Current or Dated; AI files telegraphic; no private details | `shared/criteria-list.md`; copies into `repo/setup-repo/assets/rules/` |
| C-7 | lint-docs, privacy --strict, copies, `repo/run-all.sh --changed origin/main` pass | this PR Build |
| C-8 | Ready-for-review PR; never push `main` or merge | this branch |

## Risks

- Numbered Concrete steps look like a criteria list. Script keys off `## Criteria` and `- AC-n:` only
- Explicit `max-rounds=2` on a 10-item list stays 2

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- Detecting an RFP in free prose with no `## Criteria` and no `AC-n`
- Raising `max_verify_rounds` with the large list
- Merge to `main`
