---
name: start-here
description: Route a task to the skill that fits. Use when the user says "start here", /start-here, "which skill", or is unsure which skill to run.
argument-hint: "[task]"
---

# Start here

Front door: root [README](../README.md). Read it first. This skill routes.

Say `/rapirvwdm` and the idea when no request exists. The name spells one full turn: request, align, plan, implement, review, verify, watch, deploy, monitor. An existing request: `/apirvwdm` starts at align. An idea comes in, the stages make the change, results come out, and those results feed the next turn. A request to make a change runs that line ([change-pipeline](../shared/change-pipeline.md)). A named shorter chain, including `/pirvwdm`, runs instead.

Three zones. Upstream: `/discover`, `/intake` (signals), `/request` (triage + create), `/align`; ends at one request. Kanban: `/plan` (pulls the top Ready card under the board's WIP limit) through `/deploy`. Bridge: `/monitor`; results feed `discover` and `intake`.

Stages one at a time: `/request`, `/align` (A), `/plan` (P), `/implement` (I), `/review` (R), `/verify` (V), `/watch` (W), `/deploy` (D), `/monitor` (M). `/apirvw` is align through watch. `/rapirvwdm` is request through monitor.

Then run one skill.

| Situation | Skill |
| --- | --- |
| Repo has no guardrails | `setup-repo` |
| Outcome is fuzzy, or what to build is open | `discover` (`discover quick` when new to it) |
| A choice between options, or ADR alternatives to weigh | `propose` (the human decides) |
| Notes, complaints, bugs, or a `monitor` report to turn into cards | `request` — triage, yes, create, then `align` |
| Task is vague or large | `align` (first move creates a request when none exists), then `apirvwdm` |
| Asked to make a change | `/rapirvwdm` when no request exists; `/apirvwdm` when one does. A named shorter chain runs instead |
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
| Diagram too big to read, or a flow picture of a system | `flow-diagram` |
| Fixed-fee engineering contract packet | `contract-review` |
| Priced engagement, before a contract | `outcome-discover`, then [outcome-billing](../engineering/outcome-billing/README.md). `request` waits until the contract is formed |
| User names a chain (`apir`, `pirvw`, `apirvwdm`) | That chain, unchanged |

A chain runs the skills its name spells, in order. Each of those skills is the procedure. Default install: manifest `core` (includes `apirvwdm`) plus `support`. Design skills link when named, or with `--skills all`. Full list: [CATALOG.md](../CATALOG.md).
