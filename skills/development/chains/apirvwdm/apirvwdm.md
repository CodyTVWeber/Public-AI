---
name: apirvwdm
description: Shorthand for align → plan → implement → review → verify → watch → deploy → monitor (plan-implement-review-watch with phases=align,plan,implement,review,verify,watch,deploy,monitor). Use when the user says "apirvwdm" or /apirvwdm.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [window=1h] [cadence=10m] [max-time=8h]"
---

# apirvwdm

Alias. Load `plan-implement-review-watch` with `phases=align,plan,implement,review,verify,watch,deploy,monitor` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
