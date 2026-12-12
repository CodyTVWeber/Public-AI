# Change pipeline

A request to make a change runs align through monitor. A shorter span runs only when the user names it.

| Work | Run |
|---|---|
| A change, including a small one | [apirvwdm](../development/chains/apirvwdm/SKILL.md): align, plan, implement, review, verify, watch, deploy, monitor | (long name: [align-to-monitor](../development/chains/align-to-monitor/SKILL.md))
| Outcome is still open | [discover](../development/plan/discover/SKILL.md) or [align](../development/plan/align/SKILL.md), then [apirvwdm](../development/chains/apirvwdm/SKILL.md) |
| Needs a ticket and has none | [atpirvwdm](../development/chains/atpirvwdm/SKILL.md) |
| User named a shorter chain | That chain. [pirvwdm](../development/chains/pirvwdm/SKILL.md) is plan, implement, review, verify, watch, deploy, monitor |

- A read, a review, or a memory note is not a change ([delegate-work](delegate-work.md))
- Code, tests, hooks, and rules are a change, however small
- A method skill (`speed-up`, `tdd`, `easy-to-change`) works inside the run. It does not replace the run
- Each station is its own skill. A chain names an intended flow and adds no steps. Any subset or order of those skills is valid.

## After `Aligned: yes`

Align is the human's go. The run then does every agreed deliverable (the whole `spec.md` scope, not the first slice) through its remaining phases, and merges per repo policy ([commit-and-ship](commit-and-ship.md)).

- Never end a turn asking go/no-go, "review and mark ready", or "start the next deliverable"; a draft PR or finished slice is a checkpoint, not a hand-back
- Plan slices cover all agreed deliverables; the run ends when each is done or a stop below holds
- Stop only for: a real blocker ([bias-to-action](bias-to-action.md#ask-only-on-a-real-blocker)), a required approval the repo or tier demands ([agent-stops](../repo/ai-risk/rules/agent-stops.md)), or an action only a human can do (meeting, access, account)
- A human-only action stops that thread only; keep the rest running and name it in `Your move:`
- `Your move:` never ends a phase still running. Start [watch](../development/ship/watch/SKILL.md) the turn the PR/MR is open and verified, unasked; its recurring ticks keep running through every `Your move:` turn until merged, closed, or `max-time`. Before ending a turn, every named phase has run, is running, or is blocked on a named human action
