---
name: apirvwdm
description: Default when asked to make a change. Chain align, plan, implement, review, verify, watch, deploy, and monitor. A named shorter chain runs instead. Use when the user says "apirvwdm" or /apirvwdm.
argument-hint: "<task>"
---

# apirvwdm

Chain [align](../../plan/align/SKILL.md), [plan](../../plan/plan/SKILL.md), [implement](../../build/implement/SKILL.md), [review](../../review/review/SKILL.md), [verify](../../build/verify/SKILL.md), [watch](../../ship/watch/SKILL.md), [deploy](../../ship/deploy/SKILL.md), and [monitor](../../ship/monitor/SKILL.md). Run each in that order. Follow each unchanged. A named shorter chain runs instead.

After a merge, continue into `deploy` with no question asked (deploy is read-only). Stop only on failure or an explicit user stop.
