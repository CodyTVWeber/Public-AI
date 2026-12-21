---
name: outcome-gate
description: Open request only after the contract is formed and the bill status is agreed. Estimated stays shut.
min-tier: fast
disable-model-invocation: true
---

# outcome-gate

Step 7 of 10. Index: [outcome-billing](../README.md). Next, only on exit 0: [outcome-deliver](../outcome-deliver/SKILL.md).

## Run

`node engineering/outcome-billing/scripts/outcome-billing_gate.mjs --file <json>`

The file needs `contract_formed: true`, `status: "agreed"`, and a non-negative `fixed_bill_usd`.

- Exit 0 → outcome-deliver, which starts [request](../../../development/request/SKILL.md).
- Any other exit → stop and report stderr. Do not start request.

`status` `estimated` stays shut. A formed flag without `agreed` stays shut.

## Does not

- Re-estimate
- Assemble a price
- Start request on a failed gate
