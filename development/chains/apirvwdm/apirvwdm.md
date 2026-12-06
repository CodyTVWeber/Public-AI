---
name: apirvwdm
description: Default when asked to make a change. Runs align, plan, implement, review, verify, watch, deploy, monitor (plan-implement-review-watch with those phases). Also when the user says "apirvwdm" or /apirvwdm. A named shorter chain runs instead.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [window=1h] [cadence=10m] [max-time=8h]"
---

# apirvwdm

Default line for a change. Load `plan-implement-review-watch` with `phases=align,plan,implement,review,verify,watch,deploy,monitor` + user args. Follow unchanged. A named shorter chain runs instead. End times: [loop-limits](../../../shared/loop-limits.md).
