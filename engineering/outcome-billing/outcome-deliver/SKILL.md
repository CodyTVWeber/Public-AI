---
name: outcome-deliver
description: Post-contract product delivery through rapirvwdm. No re-estimate and no contract price assembly.
min-tier: standard
disable-model-invocation: true
---

# outcome-deliver

Step 8 of 10. Index: [outcome-billing](../README.md). Next, after acceptance: [outcome-invoice](../outcome-invoice/SKILL.md).

## Run

Run [rapirvwdm](../../../development/chains/rapirvwdm/SKILL.md) for product delivery: request, align, write-plan, implement, review, verify, watch, deploy, monitor.

Scope is the formed contract. [write-plan](../../../development/plan/write-plan/SKILL.md) Est. size is changed lines and files. [implement](../../../development/build/implement/SKILL.md) builds that plan.

## Does not

- Estimate or assemble `fixed_bill_usd`
- Add a monitor file in outcome-billing. Monitor stays the rapirvwdm station
- Re-open [outcome-estimate](../outcome-estimate/SKILL.md)
