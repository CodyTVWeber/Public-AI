---
name: review-watch
description: Shorthand for review → verify → watch (plan-implement-review-watch with phases=review,verify,watch). Use when the user says "review-watch" or /review-watch.
argument-hint: "<task> [ticket=X] [no-plan] [fix-comments=simple|yes|no] [max-time=8h]"
---

# review-watch

Alias. Load `plan-implement-review-watch` with `phases=review,verify,watch` + user args. Follow unchanged. End times: [loop-limits](../../../../rules/loop-limits.md).
