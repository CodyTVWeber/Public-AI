---
name: monitor-ui
description: Post-deploy UI signals from logs, via the shared success predicate. Use when monitor dispatches a UI change in the post-deploy window.
---

# Monitor UI

Timing: the post-deploy window after `watch` ends.

## Command

```bash
skills/development/shared/success/scripts/define.sh --type ui --where deployed
```

## Route

Route is logging. Look for a log line that the named job on the screen finished. The parent [`monitor`](../monitor/monitor.md) playbook writes the monitoring log entry.

Do not drive a browser in this skill.

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.