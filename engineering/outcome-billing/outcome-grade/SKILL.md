---
name: outcome-grade
description: Deterministic per-domain gap grades. The script scores covered, partial, and absent. No price.
min-tier: fast
disable-model-invocation: true
---

# outcome-grade

Step 2 of 10. Index: [outcome-billing](../README.md). Next: [outcome-estimate](../outcome-estimate/SKILL.md).

## Run

`node engineering/outcome-billing/scripts/outcome-billing_grade.mjs --file <json>`

Scores: `covered` 0, `partial` 1, `absent` 2. Same input, same `score_total`. Evidence scales: [grades](../references/outcome-billing_grades.md). Those scales do not replace this score.

## Stop

If the exit code is not 0, stop and report stderr. If a score was edited by hand, stop and report.

## Does not

- Set `fixed_bill_usd`
- Start [request](../../../development/request/SKILL.md)
- Treat `score_total` as hours or a fee
