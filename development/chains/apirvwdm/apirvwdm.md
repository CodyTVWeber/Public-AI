---
name: apirvwdm
description: Default when a request already exists. Intended flow: align, then plan, then implement, then review, then verify, then watch, then deploy, then monitor. Any subset or order is valid. A named shorter chain runs instead. Use when the user says "apirvwdm" or /apirvwdm. Long name: align-to-monitor.
argument-hint: "<task>"
---

# apirvwdm

Intended flow: align, then plan, then implement, then review, then verify, then watch, then deploy, then monitor. Any subset or order of these skills is valid. A named shorter chain runs instead. Follow each skill; this chain adds no steps. A request already exists, so this chain starts at align. No request → align's first move creates one, or run [rapirvwdm](../rapirvwdm/SKILL.md). Slash alias: `/align-to-monitor`.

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
