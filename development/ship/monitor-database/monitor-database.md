---
name: monitor-database
description: Post-deploy database signals as read-only checks, via the shared success predicate. Use when monitor dispatches a migration in the post-deploy window.
---

# Monitor database

Timing: the post-deploy window after `watch` ends.

## Command

```bash
development/shared/success/scripts/define.sh --type database --where deployed
```

## Route

Route is emulate human checks: read-only `SELECT` only. Steps from stdout are BASELINE and AFTER. BASELINE stands in for BEFORE. The live object is AFTER.

Do not apply migrations. Do not roll back.

## Procedure

Follow [database](../monitor/references/database.md) for signal shape and fail rules.

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.

## Drift

Read-only drift check: [database](../../build/verify-change/references/database.md#drift).