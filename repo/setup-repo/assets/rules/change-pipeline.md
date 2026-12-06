# Change pipeline

A change runs at least plan through monitor. Upstream stages are for work that is not yet agreed. A shorter span runs only when the user names it.

| Work | Run |
|---|---|
| Agreed, including a small change | [pirvwdm](../development/chains/pirvwdm/SKILL.md): plan, implement, review, verify, watch, deploy, monitor |
| Vague, large, or the outcome is open | [discover](../development/plan/discover/SKILL.md) or [align](../development/plan/align/SKILL.md), then [apirvwdm](../development/chains/apirvwdm/SKILL.md) |
| Needs a ticket and has none | [atpirvwdm](../development/chains/atpirvwdm/SKILL.md) |
| User named a shorter alias | That alias |

- A read, a review, or a memory note is not a change ([delegate-work](delegate-work.md))
- Code, tests, hooks, and rules are a change, however small
- A method skill (`speed-up`, `tdd`, `easy-to-change`) works inside the run. It does not replace the run
- Stages and loops: [plan-implement-review-watch](../development/chains/plan-implement-review-watch/SKILL.md)
