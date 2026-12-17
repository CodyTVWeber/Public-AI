# Fixed bill

Assembly: [outcome-billing_cost-assembly](../references/outcome-billing_cost-assembly.md). Amounts: [outcome-settle](../outcome-settle/SKILL.md).

## Estimator output

| Field | Value |
| --- | --- |
| `human_judgment_usd` | {{n}} |
| `ai_infra_usd` | {{n}} |
| `fixed_bill_usd` | {{n}} |
| `status` | estimated |

## Amount kinds

| Kind | Value |
| --- | --- |
| estimated | `fixed_bill_usd` above |
| agreed | unset until a person marks the formed contract agreed |
| receipted | unset until recipient, amount, and purpose match |

Assembly does not authorize pay. [outcome-gate](../outcome-gate/SKILL.md) stays shut while `status` is `estimated`.
