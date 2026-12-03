---
name: rw
description: Shorthand for review → verify → watch (plan-implement-review-watch with phases=review,verify,watch). Use when the user says "rw" or /rw.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [max-time=8h]"
---

# rw

Alias. Load `plan-implement-review-watch` with `phases=review,verify,watch` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
