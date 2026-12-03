---
name: implement-review-watch
description: Shorthand for implement → review → verify → watch (plan-implement-review-watch with phases=implement,review,verify,watch). Use when the user says "implement-review-watch" or /implement-review-watch.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [max-time=8h]"
---

# implement-review-watch

Alias. Load `plan-implement-review-watch` with `phases=implement,review,verify,watch` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
