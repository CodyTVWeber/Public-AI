# Context window

Working context cap: 200000 tokens (200k). Checkpoint at ~150k. A user message, skill, or repo rule that names another cap wins for that work.

| When | Do |
|---|---|
| Under ~150k | Continue. Drop stale tool output as you go |
| ~150k, or the rest of the work won't fit in the remaining 50k | Checkpoint: commit green work, write handoff or state (done, next step, files touched, open problems), then continue or end the turn ([implement §Budget](../development/build/implement/implement.md)) |
| At or over the cap | Autocompact before the next large read, write, or tool call |
| At or past ~150k, before spawning a worker | Checkpoint first (commit green work, write state), then spawn; never after the handoff |
| Host reports no token count | Estimate. Checkpoint and compact at the same marks anyway |

- Cap is the working maximum, including when the model window is larger
- Autocompact: run the host compact when one exists. Otherwise replace history with a short state and continue
- Keep: goal, constraints, decisions, open work, paths, latest error, and any named cap
- Drop: raw tool dumps, repeated file bodies, finished side paths, restated plans
- Never raise the cap to finish a task. Checkpoint, compact, then continue
- Count host context tokens, not one message
