---
name: outcome-settle
description: Match estimated, agreed, and receipted amounts. Close only on a full match. Do not reopen the estimate.
min-tier: standard
disable-model-invocation: true
---

# outcome-settle

Step 10 of 10. Index: [outcome-billing](../README.md). Amounts: [payments](../../../life/payments/SKILL.md).

## Run

Keep the three amounts distinct:

| Kind | Source | Closes? |
| --- | --- | --- |
| Estimated | [outcome-estimate](../outcome-estimate/SKILL.md) `fixed_bill_usd` | No |
| Agreed | Formed contract after [outcome-gate](../outcome-gate/SKILL.md) | No |
| Receipted | Payment receipt | Only when recipient, amount, and purpose match |

Compare with `node life/payments/scripts/payment-match.mjs`. Exit 1 → leave the obligation open and name the field that differs.

## Does not

- Reopen the estimate
- Assemble another price
- Invent a paid row
- Treat the estimated figure as the receipt
