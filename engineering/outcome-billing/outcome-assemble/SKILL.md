---
name: outcome-assemble
description: Write fixed_bill_usd and the two cost lines into the contract variables. The only cost assembly.
min-tier: fast
disable-model-invocation: true
---

# outcome-assemble

Step 4 of 10. Index: [outcome-billing](../README.md). Next: [outcome-form](../outcome-form/SKILL.md).

## Run

1. Read `fixed_bill_usd`, `human_judgment_usd`, `ai_infra_usd`, and `status` from the estimate JSON. If any value is missing, stop and report.
2. Write those fields into contract `variables.json`. `status` stays `estimated`. If the file cannot be written, stop and report.
3. Hand off to outcome-form.

This is the only cost assembly. Rule: [cost assembly](../references/outcome-billing_cost-assembly.md). [write-plan](../../../development/plan/write-plan/SKILL.md) and [implement](../../../development/build/implement/SKILL.md) do not do it.

## Does not

- Change the amount
- Start [request](../../../development/request/SKILL.md)
- Run a delivery stage
