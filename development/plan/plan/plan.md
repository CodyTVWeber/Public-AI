---
name: plan
description: Shorthand for write-plan. Use for "plan" or /plan.
argument-hint: "<task>"
---

# plan

Alias. Load `write-plan` with user args. Follow unchanged. Plan depth: [tier-depth](../../../shared/tier-depth.md).

Stands alone. A chain may run it in any order with other skills. `implement` can build the plan. `review` can read it when implement is not in the run.

[delegate-work](../../../shared/delegate-work.md) may hand a plan here. Then `implement` spawns workers.
