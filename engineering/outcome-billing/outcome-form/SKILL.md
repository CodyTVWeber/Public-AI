---
name: outcome-form
description: Form the contract from the assembled price through the contract pipeline. Does not start delivery.
min-tier: standard
disable-model-invocation: true
---

# outcome-form

Step 5 of 10. Index: [outcome-billing](../README.md). Next: [outcome-packet](../outcome-packet/SKILL.md).

## Run

Build the packet with [contract-build](../../../development/contract-pipeline/SKILL.md). Stages, in order:

- [contract-dissect](../../../development/contract-pipeline/skills/contract-dissect/SKILL.md)
- [contract-clarify](../../../development/contract-pipeline/skills/contract-clarify/SKILL.md)
- [contract-plan](../../../development/contract-pipeline/skills/contract-plan/SKILL.md)
- [contract-implement](../../../development/contract-pipeline/skills/contract-implement/SKILL.md)
- [contract-verify](../../../development/contract-pipeline/skills/contract-verify/SKILL.md)
- [contract-generate](../../../development/contract-pipeline/skills/contract-generate/SKILL.md)

`variables.json` already holds `fixed_bill_usd`. Apply [contract-client](../../../development/review/contract-review/contract-client.md). If a stage fails, stop and report.

## Does not

- Change `fixed_bill_usd`
- Start [request](../../../development/request/SKILL.md)
- Re-run [outcome-estimate](../outcome-estimate/SKILL.md)
