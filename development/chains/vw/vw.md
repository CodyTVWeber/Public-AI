---
name: vw
description: Shorthand for verify → watch (plan-implement-review-watch with phases=verify,watch). Use when the user says "vw" or /vw.
argument-hint: "<pr> [fix-comments=simple|yes|no] [max-time=8h]"
---

# vw

Alias. Load `plan-implement-review-watch` with `phases=verify,watch` + user args. Follow unchanged. Same worker runs both phases. End times: [loop-limits](../../../shared/loop-limits.md).
