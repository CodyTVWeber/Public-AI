# Cost assembly

Pre-contract. Owner: [outcome-assemble](../outcome-assemble/SKILL.md). Flow: [outcome-billing_pipeline](outcome-billing_pipeline.md).

## When

Contract formation, after [outcome-estimate](../outcome-estimate/SKILL.md) and before [outcome-form](../outcome-form/SKILL.md).

[write-plan](../../../development/plan/write-plan/SKILL.md) and [implement](../../../development/build/implement/SKILL.md) do not assemble `fixed_bill_usd`. The delivery chain does not run in this step.

## Input

Estimator JSON:

| Field | Rule |
| --- | --- |
| `human_judgment_usd` | Present, non-negative |
| `ai_infra_usd` | Present, non-negative |
| `fixed_bill_usd` | Present, non-negative |
| `status` | `estimated` |

Missing field: stop. Do not invent a figure.

Arithmetic lives in [outcome-billing_estimate.mjs](../scripts/outcome-billing_estimate.mjs). This file does not restate it. Domain worksheets are evidence, not a second bill ([outcome-billing_grades](outcome-billing_grades.md)).

## Output

Write those fields into contract `variables.json`. `status` stays `estimated`.

Packet shape: [outcome-billing_fixed-bill](../templates/outcome-billing_fixed-bill.md).

## Gate

Assembly does not start [request](../../../development/request/SKILL.md) and does not authorize pay.

[outcome-gate](../outcome-gate/SKILL.md) opens request only when the contract is formed and `status` is `agreed`. The pipeline edge is that pair. `estimated` stays shut.
