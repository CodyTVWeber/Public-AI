---
name: outcome-invoice
description: Invoice the agreed fixed bill as AI infrastructure and human judgment, kept apart. No re-estimate.
min-tier: standard
disable-model-invocation: true
---

# outcome-invoice

Step 9 of 10. Index: [outcome-billing](../README.md). Rules: [dual-cost](../references/outcome-billing_dual-cost.md). Next: [outcome-settle](../outcome-settle/SKILL.md).

## Run

Invoice the agreed `fixed_bill_usd` from the formed contract.

- Keep AI infrastructure apart from human judgment hours, or bill the fixed fee and still show human review as the driver's work
- One plain sentence on AI use. State AI use before the work
- Bill actual human hours when the terms are hourly: briefing, prompting, QA, review, revisions

## Does not

- Bill autonomous agent runtime, unspent hours, or equivalent pre-AI hours
- Attach token or prompt dumps
- Re-estimate or assemble a replacement `fixed_bill_usd`
- Drop human review because the work was faster
