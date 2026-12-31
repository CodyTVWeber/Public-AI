---
name: align-to-monitor
description: Shorthand for apirvwdm. Same chain as apirvwdm. Default chain: change-pipeline. Use when the user says "align to monitor", "align-to-monitor", or /align-to-monitor.
argument-hint: "<task>"
disable-model-invocation: true
---

# align-to-monitor

Alias. Load `apirvwdm` with user args. Follow unchanged.

Same chain as [apirvwdm](../apirvwdm/SKILL.md). Boundary: [Flow](../README.md#flow). When to run: [change-pipeline](../../../shared/change-pipeline.md). Standing CI after merge: merge → deploy → monitor via [`post-merge-monitor`](../../ship/post-merge-monitor/SKILL.md).
