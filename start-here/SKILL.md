---
name: start-here
description: Route a task to the skill that fits. Use when the user says "start here", /start-here, "which skill", or is unsure which skill to run.
argument-hint: "[task]"
---

# Start here

Front door: root [README](../README.md). Read it first. This skill routes.

Say `/apirvwdm` and the idea. The letters spell one full turn of the flywheel: Align, Plan, Implement, Review, Verify, Watch, Deploy, Monitor. An idea comes in, the stages make the change, results come out, and those results feed the next turn. A request to make a change runs that line ([change-pipeline](../shared/change-pipeline.md)). A named shorter chain, including `/pirvwdm`, runs instead.

Three zones. Upstream: `/discover`, `/intake` (triage), `/align`, `/ticket`; ends at a card in Ready. Kanban: `/plan` (pulls the top Ready card under the board's WIP limit) through `/deploy`. Bridge: `/monitor`; results feed `discover` and `intake`.

Stages one at a time: `/align` (A), `/ticket` (T), `/plan` (P), `/implement` (I), `/review` (R), `/verify` (V), `/watch` (W), `/deploy` (D), `/monitor` (M). String the letters for a turn (`/apirvw` is A through W).

Then run one skill.

| Situation | Skill |
| --- | --- |
| Repo has no guardrails | `setup-repo` |
| Outcome is fuzzy, or what to build is open | `discover` (`discover quick` when new to it) |
| Notes, complaints, bugs, or a `monitor` report to turn into cards | `intake` — triage, then `ticket` |
| Task is vague or large | `align`, then `apirvwdm` |
| Asked to make a change | `/apirvwdm` (align through monitor). A named shorter chain runs instead |
| Diff needs a verdict | `review` |
| PR is open | `watch` |
| PR is merged | `deploy`, then `monitor` |
| Bug will not stay reproduced | `diagnosing-bugs` |
| Script, test, startup, pipeline, build, deploy, query, or hook is slow | `speed-up` |
| Behavior change needs tests | `tdd` |
| Module shape is the question | `codebase-design` |
| A change is hard, or one reason touches many files | `easy-to-change` |
| Session had corrections, blocks, or lessons to keep | `learn` |
| Dead code, unused symbols, dangling refs, unused deps | `dead-code` |
| User trains the AI, names intern steps, or gives a workflow recording | `intern-train` |
| Illustrated how-to PDF for a non-technical person | `explain-steps` |
| Fixed-fee engineering contract packet | `contract-review` |
| User names a chain (`apir`, `pirvw`, `apirvwdm`) | That chain, unchanged |

A chain runs the skills its name spells, in order. Each of those skills is the procedure. Default install: manifest `core` (includes `apirvwdm`) plus `support`. Design skills link when named, or with `--skills all`. Full list: [CATALOG.md](../CATALOG.md).
