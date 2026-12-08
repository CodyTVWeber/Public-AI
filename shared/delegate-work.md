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
- Brief each worker with: goal, scope, constraints, report shape. A brief may name a box and an overrun log path

## Time box

A box is instrumentation: it flags slow or bad parts of the system. Never a reason to stop early or cut scope.

| Tier | Expected wall time |
|---|---|
| `fast` | 5 min |
| `standard` | 10 min |
| `smart` | 15 min |

- Box hit: never stop, never cut scope. Append `<UTC> · <step> · <minutes> · <cause>` to `/tmp/pir-<topic>/overruns.md` (or the brief's log path), then keep going
- A step over ~5 min logs its own line
- Cause: a short free word for where the time went, e.g. slow tool, full suite, wait, retry, missing doc, permission prompt, env setup
- Worker report: lists each overrun line
- Lead: a report with ≥1 overrun → start `learn` on those lines at once, as a background agent (`standard`, `high`) given the lines, the transcript path when known, and the run log. Never wait on it; never block the next phase
- `learn` treats each cause as a root-cause candidate: script, doc, allow-list, or skill step
- Only hard stop: the context checkpoint ([context-window](context-window.md))
