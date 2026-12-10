# Criteria coverage

Date: 2026-12-10
**Branch:** `cursor/criteria-coverage-4cac`
**Status:** implemented

## Context

Extend [criteria-list](../../../../shared/criteria-list.md) (merge `ca3de19`) so a list from a task, contract, RFP, or requirements pack is scanned from every source type, expanded, mapped in the plan, and proven at review. Do not add a parallel rule.

Align skipped: host cannot wait. Task names the four stages, the PIR round rule, the reply-email fixture, and the checks.

Read from: `origin/main` `d526302`.

User: ready-for-review PR; do not push `main`; do not merge. Learn lesson in the same PR when it is the same concern.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule | Extend `shared/criteria-list.md` | A second coverage skill |
| Scan types | `spec`, `rfp`, `message`, `reply`, `approval`; `none` when absent | Infer types from prose |
| Source citation | Criteria column `Source` | Path only in a sidecar list |
| Unmapped | Empty `Change` → `unmapped`, exit 1 | Advisory only |
| Critic evidence | `file:line` or a quote; `review_check-criteria.sh` | AI-only checklist |
| Rounds | Keep `plan-implement-review_defaults.sh` (3, large 5 at 7+) | Copy numbers into the rule |
| Lesson | `repo/learn/references/examples.md` row plus the rule sentence | Dated retro file |

## Why this approach

The miss is a skipped source type (a reply email). Scripts already own table shape and `file:line`. Add type coverage, source citation, and unmapped Change to the same check. AI still extracts, expands implied obligations, and judges fulfillment.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rule | Scan, build, map, critic in the existing rule | docs ~80 | none | `shared/criteria-list.md`, `AGENTS.md`, write-plan / review / PIR pointers, copies |
| checks | Enforce types, citation, unmapped, evidence | support ~120 | rule | `write-plan_check-criteria.sh`, `review_check-criteria.sh` |
| fixture | Generic reply-email sources and gate tests | support ~80 | checks | `scripts/tests/fixtures/write-plan_reply-email-*.md`, paired tests |
| lesson | Telegraphic learn example of the skip | docs ~20 | rule | `repo/learn/references/examples.md` |

## Concrete steps

1. Rule: four stages; required source types; RFP silence never overrides an explicit ask; copies `--fix`.
2. `write-plan_check-criteria.sh`: Sources table; `Source` column; `missing-source-type`, `no-source`, `unmapped`; ids in listed source files; skip line unchanged.
3. `review_check-criteria.sh`: keep missing/unmet blocking; accept `file:line` or a quote; `no-evidence` still fails.
4. write-plan §1d, review-plan, PIR README, AGENTS, shared README. Defaults script unchanged.
5. Fixture: RFP silent on per-chunk production deploy, payment, warranty; reply email states all three. Tests: unmapped blocks; missing evidence fails; source citation required; reply type or reply ids missing fails.
6. Learn examples row: every stated ask is a criterion; RFP silence never overrides.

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
| C-1 | Scanner extracts every criterion from spec, RFP, every message and reply, and prior approvals; each item cites its source; missing a source type fails | rule Scan; `missing-source-type` | this task |
| C-2 | Builder expands implied obligations: deploy cadence, payment trigger, acceptance, warranty start | rule Build; fixture rows C-1, C-2, C-3 | this task |
| C-3 | Plan maps every item before work; unmapped Change blocks implement | write-plan §1d; `unmapped` | this task |
| C-4 | Critic checks finished work item by item with `file:line` or a quote; missing item or evidence fails | review-plan; `review_check-criteria.sh` | this task |
| C-5 | Extend the existing rule; PIR rounds stay 3, and 5 when the list is 7 or more | `plan-implement-review_defaults.sh`; PIR README | this task |
| C-6 | Generic reply-email fixture: production deploy per chunk, payment on production verification, warranty at each chunk's production commissioning | `write-plan_reply-email-reply.md` | this task |
| C-7 | Tests for unmapped, missing evidence, source citation, reply-email catch | paired tests | this task |
| C-8 | lint-docs, privacy --strict, copies, `repo/run-all.sh --changed origin/main` pass | this PR Build | this task |
| C-9 | Ready-for-review PR; never push `main` or merge | this branch | this task |
| C-10 | Learn lesson in the skill's telegraphic format and location; no names or identifying dates | `repo/learn/references/examples.md`; rule sentence | this task |

## Risks

- Plans that already have a three-column Criteria table fail `bad-header` until they add `Source` and the Sources table
- Explicit `max-rounds=` still wins over the large-list cap

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- NLP extraction from unlabeled prose
- Raising `max_verify_rounds` with the large list
- Merge to `main`
