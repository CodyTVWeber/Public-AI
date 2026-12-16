# Outcome-billing skill contracts

Billing consume and produce only. Procedure stays in each `SKILL.md`. Flow: [outcome-billing_pipeline](outcome-billing_pipeline.md). Assembly: [outcome-billing_cost-assembly](outcome-billing_cost-assembly.md).

| Step | Skill | Consumes | Produces |
| --- | --- | --- | --- |
| 1 | [outcome-discover](../outcome-discover/SKILL.md) | Engagement outcome | Domain `id`, `gap`, worksheets. No price |
| 2 | [outcome-grade](../outcome-grade/SKILL.md) | Discover JSON | Per-domain score. No price |
| 3 | [outcome-estimate](../outcome-estimate/SKILL.md) | Uncovered domains, calibrated mid, engagement inputs | `fixed_bill_usd`, status `estimated` |
| 4 | [outcome-assemble](../outcome-assemble/SKILL.md) | Estimator JSON | `variables.json`, status `estimated` |
| 5 | [outcome-form](../outcome-form/SKILL.md) | `variables.json` | Contract packet |
| 6 | [outcome-packet](../outcome-packet/SKILL.md) | Packet | `VERDICT`. Fail returns to form |
| 7 | [outcome-gate](../outcome-gate/SKILL.md) | `contract_formed`, `status`, `fixed_bill_usd` | Exit 0 only when formed and `agreed` |
| 8 | [outcome-deliver](../outcome-deliver/SKILL.md) | Open gate, formed contract | [rapirvwdm](../../../development/chains/rapirvwdm/SKILL.md). No price work |
| 9 | [outcome-invoice](../outcome-invoice/SKILL.md) | Agreed bill | Dual-cost invoice lines |
| 10 | [outcome-settle](../outcome-settle/SKILL.md) | Estimated, agreed, receipted | Close only on a full match |

## Outside the price

| Skill | Billing limit |
| --- | --- |
| [write-plan](../../../development/plan/write-plan/SKILL.md) | Est. size is changed lines and files |
| [implement](../../../development/build/implement/SKILL.md) | Builds the plan. Does not assemble the bill |
| [request](../../../development/request/SKILL.md) | Starts only after the gate opens |

[review](../../../development/review/review/SKILL.md), [contract-review](../../../development/review/contract-review/SKILL.md), verify, and monitor read the packet or the delivery. They do not set `fixed_bill_usd`.
