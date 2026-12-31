# Chains

## Flow

Intake (push → pull → parse → AI fallback) ends at `.ai/intake/signals.jsonl`.
Full chain: `request` (triage, approval, create) → align → plan → implement → review → watch → deploy. Monitor is out of scope.
[intake](../intake/README.md) · [request](../request/README.md) · [change-pipeline](../../shared/change-pipeline.md) · [loop-limits](../../shared/loop-limits.md)

```mermaid
flowchart LR
  push --> pull --> parse --> ai[AI fallback] --> signals[".ai/intake/signals.jsonl"] --> request --> align --> plan --> implement --> review --> watch --> deploy
```

Named ranges over those stages. Each name is an intended flow. Any subset or order is valid. The skills hold the steps.

| Skill | Does |
|---|---|
| [align-to-monitor](align-to-monitor/SKILL.md) | Slash alias of apirvwdm |
| [apir](apir/SKILL.md) | Align through review |
| [apirvw](apirvw/SKILL.md) | Align through watch |
| [apirvwdm](apirvwdm/SKILL.md) | Align through monitor |
| [apirw](apirw/SKILL.md) | Align, plan, implement, review, watch |
| [rapir](rapir/SKILL.md) | Request, align, plan, implement, review |
| [rapirvw](rapirvw/SKILL.md) | Request, align, through watch |
| [rapirvwdm](rapirvwdm/SKILL.md) | Request, align, through monitor |
| [rapirw](rapirw/SKILL.md) | Request, align, plan, implement, review, watch |
| [rapirwdm](rapirwdm/SKILL.md) | Request, align, plan, implement, review, watch, deploy, monitor |
| [ir](ir/SKILL.md) | Implement, then review |
| [irw](irw/SKILL.md) | Implement, review, then watch the PR |
| [pi](pi/SKILL.md) | Plan, then implement |
| [pir](pir/SKILL.md) | Plan, implement, review |
| [pirvw](pirvw/SKILL.md) | Plan, implement, review, verify, watch |
| [pirvwdm](pirvwdm/SKILL.md) | Plan through monitor |
| [pirw](pirw/SKILL.md) | Plan, implement, review, watch |
| [plan-implement-review](plan-implement-review/SKILL.md) | Intended flow: plan, implement, review |
| [rw](rw/SKILL.md) | Review, then watch the PR |
| [vw](vw/SKILL.md) | Verify, then watch the PR |
