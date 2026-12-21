---
name: outcome-estimate
description: Aggregate uncovered domains and calibrated hours into fixed_bill_usd with status estimated.
min-tier: standard
disable-model-invocation: true
---

# outcome-estimate

Step 3 of 10. Index: [outcome-billing](../README.md). Dual cost: [reference](../references/outcome-billing_dual-cost.md). Next: [outcome-assemble](../outcome-assemble/SKILL.md).

## Run

1. Uncovered domains are gap `partial` or `absent`. Covered domains add no hours.
2. When any domain is uncovered, run [estimate-calibrate](../../../development/estimate-calibrate/SKILL.md) on that remainder. If it fails, stop and report. `human_hours` is the calibrated mid. When every domain is covered, `human_hours` is 0.
3. Take `rework_allowance_hours`, `loaded_hourly_usd`, `margin`, and `ai_infra_usd` from the engagement. If one is missing, stop and report. Do not invent a rate.
4. Run `node engineering/outcome-billing/scripts/outcome-billing_estimate.mjs --file <json>`. If the exit code is not 0, stop and report stderr.

The script prints `fixed_bill_usd` and `status` `estimated`. Formula: the dual-cost fixed-fee floor plus `ai_infra_usd`. Model generation minutes stay out. Flow: [pipeline](../references/outcome-billing_pipeline.md). Worksheets do not replace this script.

## Does not

- Open [request](../../../development/request/SKILL.md). The [gate](../outcome-gate/SKILL.md) is the only link.
- Mark the figure agreed
- Assemble the contract. That is the next step
