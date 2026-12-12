# Criteria list

When work arrives with a list of criteria to fulfill (contract terms, RFP requirements, client asks, acceptance criteria): scan every source, expand implied items, map every item, then prove every item.

## Scan

Source types, all required (`none` when absent): spec, rfp, message, reply, approval.
Each item cites its source location. A missing type fails `write-plan_check-criteria.sh`.
Every ask in any source (email, call, chat, RFP) is a criterion. RFP silence never overrides an explicit ask.

## Build

Expand each item to checkable obligations, including implied: deploy cadence, payment trigger, acceptance, warranty start.

## Plan

[write-plan](../development/plan/write-plan/write-plan.md) §1d: Sources table plus Criteria table (Id, Criterion, Change, Source). `write-plan_check-criteria.sh` exits 0. Empty Change is unmapped and blocks implement. Skip line when there is no list. Numbered list also: [strict-requirements](strict-requirements.md).

## Review

[review-plan](../development/review/review-plan/review-plan.md): each Id, one by one. `review_check-criteria.sh` exits 0. Cite `file:line` or a quote. Result `unmet`, a missing Id, or missing evidence is blocking (bug). [review-logic](../development/review/review-logic/review-logic.md) judges that the cited change fulfills the item.

## Rounds

[plan-implement-review](../development/chains/plan-implement-review/plan-implement-review.md): a large list raises `max_rounds`. Numbers: `plan-implement-review_defaults.sh` (the only source). `pir-args.sh criteria-count=N` or the plan table. Explicit `max-rounds=` wins.

## Scripts

| Check | Script |
| --- | --- |
| Source types, citation, unmapped Change, table shape, AC coverage, count, cap | `write-plan_check-criteria.sh` |
| Each Id has `file:line` or a quote; unmet or missing | `review_check-criteria.sh` |
| Round counts and large threshold | `plan-implement-review_defaults.sh` |

AI judges extraction, implied obligations, and fulfillment. Scripts judge presence, shape, counts, and evidence citations.
