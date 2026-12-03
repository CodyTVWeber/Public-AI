---
name: irw
description: Shorthand for implement → review → verify → watch (plan-implement-review-watch with phases=implement,review,verify,watch). Use when the user says "irw" or /irw.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [max-time=8h]"
---

# irw

Alias. Load `plan-implement-review-watch` with `phases=implement,review,verify,watch` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
