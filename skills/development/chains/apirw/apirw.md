---
name: apirw
description: Shorthand for align → plan → implement → review → verify → watch (plan-implement-review-watch with phases=align,plan,implement,review,verify,watch). Use when the user says "apirw" or /apirw.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [max-time=8h]"
---

# apirw

Alias. Load `plan-implement-review-watch` with `phases=align,plan,implement,review,verify,watch` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
