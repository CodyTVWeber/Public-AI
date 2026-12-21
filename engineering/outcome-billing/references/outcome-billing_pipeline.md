# Outcome-billing flow

Index: [outcome-billing](../README.md). Dual cost: [outcome-billing_dual-cost](outcome-billing_dual-cost.md). Grades: [outcome-billing_grades](outcome-billing_grades.md). Assembly: [outcome-billing_cost-assembly](outcome-billing_cost-assembly.md). Contracts: [outcome-billing_stations](outcome-billing_stations.md).

The estimator writes `fixed_bill_usd` with status `estimated` and feeds contract formation. The delivery chain is post-contract. The edge from the estimate into `request` opens only when the contract is formed and the bill is `agreed`.

```mermaid
flowchart TB
  subgraph disc [Discovery]
    DS[Security]
    DX[UX / UI]
    DSEO[SEO]
    DC[Company type / WTP]
  end
  subgraph grade [Gap grades]
    G[Domain worksheets]
    G --> S[ai_friendliness_score]
    G --> H[est_human_hours]
    G --> C[est_ai_compute_cost]
    G --> A[admin_overhead]
  end
  subgraph est [Estimator]
    F[fixed_bill_usd estimated]
  end
  subgraph formed [Contract formation]
    ASM[outcome-assemble]
    FRM[outcome-form]
    PKT[outcome-packet]
  end
  subgraph chain [Delivery chain rapirvwdm]
    direction LR
    req[request] --> al[align] --> pl[plan] --> im[implement] --> rv[review] --> vf[verify] --> wt[watch] --> dp[deploy] --> mn[monitor]
  end
  DS --> G
  DX --> G
  DSEO --> G
  DC --> G
  S --> F
  H --> F
  C --> F
  A --> F
  F --> ASM --> FRM --> PKT
  F -. "contract formed / agreed" .-> req
```

[outcome-gate](../outcome-gate/SKILL.md) is that edge. Status `estimated` keeps it shut. [write-plan](../../../development/plan/write-plan/SKILL.md) and [implement](../../../development/build/implement/SKILL.md) do not estimate or assemble `fixed_bill_usd`.

## Discovery domains

Worksheets for the four domains. Other domains stay `id` + `gap` on [outcome-discover](../outcome-discover/SKILL.md).

| Domain | Worksheet |
| --- | --- |
| security | [outcome-billing_gap-security](../templates/outcome-billing_gap-security.md) |
| ux | [outcome-billing_gap-ux](../templates/outcome-billing_gap-ux.md) |
| seo | [outcome-billing_gap-seo](../templates/outcome-billing_gap-seo.md) |
| company | [outcome-billing_gap-company](../templates/outcome-billing_gap-company.md) |

Record: [outcome-billing_domain-output](../templates/outcome-billing_domain-output.md). Packet: [outcome-billing_fixed-bill](../templates/outcome-billing_fixed-bill.md).
