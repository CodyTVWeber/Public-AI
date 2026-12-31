# Outcome billing

Sequenced chain of 10 skills. Price is estimated and assembled before the contract. [rapirvwdm](../../development/chains/rapirvwdm/SKILL.md) is product delivery after that contract is formed. This folder has no monitor file. Monitor stays the delivery station.

Dual cost: [outcome-billing_dual-cost](references/outcome-billing_dual-cost.md). Actuals telemetry: [work-telemetry](../work-telemetry/). Flow: [outcome-billing_pipeline](references/outcome-billing_pipeline.md). Grades: [outcome-billing_grades](references/outcome-billing_grades.md). Assembly: [outcome-billing_cost-assembly](references/outcome-billing_cost-assembly.md). Contracts: [outcome-billing_stations](references/outcome-billing_stations.md). Pipeline: [change-pipeline](../../shared/change-pipeline.md).

## Price before the contract

Discovery AIs, then deterministic gap grades, then the aggregated estimator. Output `fixed_bill_usd` with status `estimated` into [estimate-calibrate](../../development/estimate-calibrate/SKILL.md) and [contract-build](../../development/contract-pipeline/SKILL.md).

| Step | Skill | Job |
| --- | --- | --- |
| 1 | [outcome-discover](outcome-discover/SKILL.md) | Discovery AIs. Domains and gap labels. No price |
| 2 | [outcome-grade](outcome-grade/SKILL.md) | Per-domain scores from a fixed rubric |
| 3 | [outcome-estimate](outcome-estimate/SKILL.md) | `fixed_bill_usd`, status `estimated` |

## Contract formation

| Step | Skill | Job |
| --- | --- | --- |
| 4 | [outcome-assemble](outcome-assemble/SKILL.md) | Only cost assembly, into contract variables |
| 5 | [outcome-form](outcome-form/SKILL.md) | contract-dissect through contract-generate |
| 6 | [outcome-packet](outcome-packet/SKILL.md) | contract-review of the packet |

## Gate

| Step | Skill | Job |
| --- | --- | --- |
| 7 | [outcome-gate](outcome-gate/SKILL.md) | `request` only when the contract is formed and the bill is `agreed` |

The estimator does not start `request`. The gate is conditional. Status `estimated` stays shut.

## Delivery after the contract

[write-plan](../../development/plan/write-plan/SKILL.md) and [implement](../../development/build/implement/SKILL.md) do not estimate or assemble `fixed_bill_usd`.

| Step | Skill | Job |
| --- | --- | --- |
| 8 | [outcome-deliver](outcome-deliver/SKILL.md) | Delivery chain ([Flow](../../development/chains/README.md#flow)). No price work |
| 9 | [outcome-invoice](outcome-invoice/SKILL.md) | Invoice the agreed bill on the dual-cost split |
| 10 | [outcome-settle](outcome-settle/SKILL.md) | Estimated, agreed, and receipted stay distinct |
