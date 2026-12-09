# Criteria list

When work arrives with a list of criteria to fulfill (contract terms, RFP requirements, client asks, acceptance criteria): map every item, then prove every item.

## Plan

[write-plan](../development/plan/write-plan/write-plan.md) §1d: one Criteria table row per item (Id, Criterion, Change). `write-plan_check-criteria.sh` exits 0. Skip line when there is no list.

## Review

[review-plan](../development/review/review-plan/review-plan.md): each Id, one by one. `review_check-criteria.sh` exits 0. Cite `file:line`. Result `unmet` or a missing Id is blocking (bug). [review-logic](../development/review/review-logic/review-logic.md) judges that the cited change fulfills the item.

## Rounds

[plan-implement-review](../development/chains/plan-implement-review/plan-implement-review.md): a large list raises `max_rounds`. Numbers: `plan-implement-review_defaults.sh` (the only source). `pir-args.sh criteria-count=N` or the plan table. Explicit `max-rounds=` wins.

## Scripts

| Check | Script |
| --- | --- |
| Table shape, AC coverage, count, cap | `write-plan_check-criteria.sh` |
| Each Id has `file:line`; unmet or missing | `review_check-criteria.sh` |
| Round counts and large threshold | `plan-implement-review_defaults.sh` |

AI judges fulfillment. Scripts judge presence, shape, counts, and evidence citations.
