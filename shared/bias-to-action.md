# Bias to action

Low-risk or no-risk repo: do the work, then ship it. No confirmation round. Doing the work still runs [change-pipeline](change-pipeline.md).

| Repo | Default |
| --- | --- |
| Low-risk (`.mr-size` `risk: low` or `none`, [small-mrs](small-mrs.md#low-risk-repos)) or merge profile `yolo` ([merge-policy](../repo/ai-risk/rules/merge-policy.md)) | Change, commit, merge, push per [commit-and-ship](commit-and-ship.md). Report after. `none`: also push after every green commit |
| Any other tier or profile | That tier's policy ([risk-tiers](../repo/ai-risk/rules/risk-tiers.md), [agent-stops](../repo/ai-risk/rules/agent-stops.md)) |

## Ask only on a real blocker

Before any ask: search the provided context, repo, plan, tracker, and memory — and the question's own text. Research before asserting; state confidence; verify against official docs when unsure. Ask only when a wrong guess has real consequences or the answer is genuinely unknowable. Never re-ask something already answered. Settled → one `Assumption:` line, proceed. Worker or orchestrator "X decides" lists: mark each known default; drop those before the human sees them (`shared/bias-to-action_filter-asks.mjs`).

- Irreversible or outward-facing harm beyond the repo (external systems, people, data)
- Ambiguity the code, docs, and history cannot settle
- A red line in `AGENTS.md` (privacy, force push, hook bypass)
- Legal, privacy, or licensing doubt
- A review item (PR/MR thread) needs the user: ask on that thread, one chat line linking it ([external-system-writes](conversation/external-system-writes.md))
- A failing check: fix it first ([chase-root-cause](chase-root-cause.md)); ask only when this agent cannot

## Never

- "Shall I proceed?" on a reversible in-repo change
- Asking for or relaying what context, a script, test, doc, or the ask's own text already answers ([deterministic-checks](deterministic-checks.md))
