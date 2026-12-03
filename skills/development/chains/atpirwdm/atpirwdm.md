---
name: atpirwdm
description: Shorthand for align → ticket → plan → implement → review → verify → watch → deploy → monitor (plan-implement-review-watch with phases=align,ticket,plan,implement,review,verify,watch,deploy,monitor). Use when the user says "atpirwdm" or /atpirwdm.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [window=1h] [cadence=10m] [max-time=8h]"
---

# atpirwdm

Alias. Load `plan-implement-review-watch` with `phases=align,ticket,plan,implement,review,verify,watch,deploy,monitor` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
