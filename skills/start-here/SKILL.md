---
name: start-here
description: Route a task to the skill that fits. Use when the user says "start here", /start-here, "which skill", or is unsure which skill to run.
argument-hint: "[task]"
---

# Start here

Front door: root [README](../../README.md). Read it first. This skill routes.

Say `/apirvwdm` and the idea. The letters spell one full turn of the flywheel: Align, Plan, Implement, Review, Verify, Watch, Deploy, Monitor. An idea comes in, the stages make the change, results come out, and those results feed the next turn. `/apirvw` stops at Watch.

Stages one at a time: `/align` (A), `/ticket` (T), `/plan` (P), `/implement` (I), `/review` (R), `/verify` (V), `/watch` (W), `/deploy` (D), `/monitor` (M). String the letters for a turn (`/apirvw` is A through W).

Then run one skill.

| Situation | Skill |
| --- | --- |
| Repo has no guardrails | `setup-repo` |
| Task is vague or large | `align` — agree the work with the human first |
| Task is agreed | `write-plan`, then `implement` |
| Diff needs a verdict | `review` |
| PR is open | `watch` |
| PR is merged | `deploy`, then `monitor` |
| Bug will not stay reproduced | `diagnosing-bugs` |
| Behavior change needs tests | `tdd` |
| Module shape is the question | `codebase-design` |
| The idea should take a full turn | `/apirvwdm` |
| User typed a chain alias (`apir`, `pirvw`) | That alias, unchanged |

Aliases only select stages. The long skill is the procedure. Default install: manifest `core` plus `support`. Design skills link when named, or with `--skills all`. Full list: [CATALOG.md](../CATALOG.md).
