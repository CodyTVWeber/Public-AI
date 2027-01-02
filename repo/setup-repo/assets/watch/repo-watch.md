# Repo watch

Current. Behavioral rules: Public-AI skill `watch` (`development/ship/watch/watch.md`). This file is the consumer scaffold; do not restate the skill.

## Per-PR

- Watch until merged or closed. Never end at handed off, held for review, waiting on checks, or green/ready
- Event-driven only. No polling while nothing changes. Human-only hold → no agent runs
- Backoff on retries/fixes: 5m → 15m → 1h → 4h. Cap 3 attempts per failure signature; then report once; wake only on new push, default-branch change, or human comment

## Repo-level (required)

Per-agent PR/CI subscriptions alone are not enough. Wire host events:

| Event | Scope | Action |
|---|---|---|
| `ci-failed` | All open PRs/MRs and the default branch | Wake `watch`; same React and backoff |
| `pr-opened` | This repo | Enroll that PR/MR into watch until merge/close |

No busy polling.
