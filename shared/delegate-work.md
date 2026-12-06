# Delegate work

A request to make a change runs align through monitor (`apirvwdm`). A named shorter chain runs instead. Inside that line, the lead does not implement. Plan, then hand off.

| Task | Who | How |
|---|---|---|
| Review, decision | Lead | inline |
| Tiny write: one or few lines, a memory/state note | Lead | inline |
| Targeted read: known file, symbol, or range | Lead | inline |
| Plan (more than a tiny note) | Lead or plan-builder | [change-pipeline](change-pipeline.md), not a plan left unrun |
| Implement | Worker | `implement`, inside that run |
| Widespread read, test, lint, git volume | Worker | via `implement` |
| Independent disjoint slices | Parallel workers | plan's Slices; `implement` runs them |

- Lead loads `implement` to hand off. Never implement inline when a worker can run
- A code, test, hook, or rule edit is a change, however small. It runs [change-pipeline](change-pipeline.md). A memory note stays inline
- Lead may load `write-plan` / `plan`, or spawn a plan-builder. Then the rest of that run, not `implement` alone
- Before every spawn: the pre-spawn check in [pick-model](pick-model.md#before-every-spawn)
- One long-lived worker per stream: resume it; never a fresh one per step
- Parallel workers only when scopes are disjoint and independent
- Several independent tasks → one worker each, in parallel; never queue them on one worker
- New scope while a worker runs → a new parallel worker, or the next brief; never grow a running worker's job
- Worker report = lead's input: verify key claims against the source; never paste raw dumps into replies or docs
- Brief each worker with: goal, scope, constraints, report shape, time box (default 15 min wall clock)
