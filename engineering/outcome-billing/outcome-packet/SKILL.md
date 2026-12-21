---
name: outcome-packet
description: Review the formed contract packet before the delivery gate. Read-only. A fail returns to contract formation.
min-tier: standard
disable-model-invocation: true
---

# outcome-packet

Step 6 of 10. Index: [outcome-billing](../README.md). Next: [outcome-gate](../outcome-gate/SKILL.md).

## Run

Run [contract-review](../../../development/review/contract-review/SKILL.md) on the packet.

- `VERDICT: FAIL` → stop and report. Return to [outcome-form](../outcome-form/SKILL.md). Do not start request.
- `VERDICT: PASS` → hand off to outcome-gate.

Read-only. Do not edit the packet.

## Does not

- Change `fixed_bill_usd`
- Start [request](../../../development/request/SKILL.md) from this step
- Treat a pass as delivery
