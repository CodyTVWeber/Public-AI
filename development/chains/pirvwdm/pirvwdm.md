---
name: pirvwdm
description: Shorthand for plan → implement → review → verify → watch → deploy → monitor (plan-implement-review-watch with phases=plan,implement,review,verify,watch,deploy,monitor). Use when the user says "pirvwdm", "plan to monitor", or /pirvwdm. A named shorter chain. A change that was not named runs apirvwdm.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [window=1h] [cadence=10m] [max-time=8h]"
---

# pirvwdm

Alias. Load `plan-implement-review-watch` with `phases=plan,implement,review,verify,watch,deploy,monitor` + user args. Follow unchanged. End times: [loop-limits](../../../shared/loop-limits.md). A named shorter chain: [change-pipeline](../../../shared/change-pipeline.md).
