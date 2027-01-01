# Over-logging

Default to over-logging, never under-logging. An unlogged failure is invisible: an error shown only on screen can go unseen for weeks.

## What to log

Log with context (action, inputs shape, user/session id as an opaque id, version, route):

- Every caught error
- Every failed user action
- Every client-side failure (UI error states, rejected fetches, unhandled rejections)
- Every silent success or no-op path (zero rows written, skipped branch). These report loudly

## Pair with secure-by-default

[secure-by-default](secure-by-default.md):

- No secrets, tokens, or PII in logs; redact at the source
- Log sinks are insert-only for clients (no read, update, or delete)
- Dedupe and rate-limit per fingerprint so loud logging cannot flood or cost-spike

## Feeds

Logs feed production monitoring, an intake, and post-deploy verification ([monitor](../development/ship/monitor/monitor.md), [automations](automations.md), [verify-change](../development/build/verify-change/verify-change.md)).

## Enforcement

- Agent judgment on every change that can fail, no-op, or catch
- `setup-repo` install copies this file into the target `.ai/rules/`
