---
name: pirvwdm
description: Shorthand for plan → implement → review → verify → watch → deploy → monitor (plan-implement-review-watch with phases=plan,implement,review,verify,watch,deploy,monitor). Use when the user says "pirvwdm", "plan to monitor", or /pirvwdm. Floor for an agreed change, including a small one.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [window=1h] [cadence=10m] [max-time=8h]"
---

# pirvwdm

Alias. Load `plan-implement-review-watch` with `phases=plan,implement,review,verify,watch,deploy,monitor` + user args. Follow unchanged. End times: [loop-limits](../../../shared/loop-limits.md). Floor for an agreed change: [change-pipeline](../../../shared/change-pipeline.md).
