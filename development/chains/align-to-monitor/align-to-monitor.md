---
name: align-to-monitor
description: Same chain as apirvwdm. Intended flow: align, then plan, then implement, then review, then verify, then watch, then deploy, then monitor. Any subset or order is valid. A named shorter chain runs instead. Default chain: change-pipeline. Use when the user says "align to monitor", "align-to-monitor", or /align-to-monitor.
argument-hint: "<task>"
disable-model-invocation: true
---

# align-to-monitor

Same chain as [apirvwdm](../apirvwdm/SKILL.md). When to run: [change-pipeline](../../../shared/change-pipeline.md). Follow each skill; this chain adds no steps.

Factory after merge: intake → align → implement → review → merge → deploy → monitor. Standing CI for deploy/monitor: [`post-merge-monitor`](../../ship/post-merge-monitor/SKILL.md).

- [align](../../plan/align/SKILL.md)
- [plan](../../plan/plan/SKILL.md)
- [implement](../../build/implement/SKILL.md)
- [review](../../review/review/SKILL.md)
- [verify](../../build/verify/SKILL.md)
- [watch](../../ship/watch/SKILL.md)
- [deploy](../../ship/deploy/SKILL.md)
- [monitor](../../ship/monitor/SKILL.md)
- [post-merge-monitor](../../ship/post-merge-monitor/SKILL.md)
