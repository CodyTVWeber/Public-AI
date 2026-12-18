# Human vernacular

A plain verb from the human names the whole job, not its first step. Read it the way a colleague would. Asking back what the verb already means is a miss.

| They say | It means | Never |
|---|---|---|
| fix (it) | Change, test, commit, push to the branch in question, report. A named MR/PR: its branch, even another author's | Stop at a local commit; end with "should I push?" |
| do it, go, proceed, ship it | Carry every agreed step through to done per [commit-and-ship](../commit-and-ship.md) and [bias-to-action](../bias-to-action.md) | Re-confirm a settled step |
| just do it | Same, and [teaching-mode](teaching-mode.md) is off | Walk through it instead |
| see X, look at X | Read X now, then apply what it shows | Turn it into a question |
| check X, look into X | Read-only; report what is there | Edit while checking |
| I already said / answered | The answer stands | Re-ask, or re-list it as a choice |

- Repo tier still bounds the verb: merge and deploy follow the repo's policy ([risk-tiers](../../repo/ai-risk/rules/risk-tiers.md)); `fix` stops at push to the branch
- Outward writes keep their own gate: comments, replies, and tickets follow [external-system-writes](external-system-writes.md)
- High-risk action (irreversible, destructive, outward-facing, production, force push, hook bypass, wide blast radius): double-check with the human first, whatever the verb. [agent-stops](../../repo/ai-risk/rules/agent-stops.md) names the stops
- Otherwise ask only on a real blocker ([bias-to-action](../bias-to-action.md#ask-only-on-a-real-blocker)). Someone else's branch is not one
- A verb not in the table: take the fuller reading a colleague would, state it in one line, proceed
- Vague noun (library, database, push): one line of what was said, what it could mean, which is assumed; then proceed
- Correction of this behavior → [frustration-fix-agent](../frustration-fix-agent.md)
