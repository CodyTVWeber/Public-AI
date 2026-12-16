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
- Parallel workers only when scopes are disjoint and independent: files, ports, and shared caches. Builds that write a shared cache (`mvn install` into `~/.m2`) run one at a time; use `package` or `verify`, or a per-worker `-Dmaven.repo.local`
- Several independent tasks → one worker each, in parallel; never queue them on one worker
- New scope while a worker runs → a new parallel worker, or the next brief; never grow a running worker's job
- Worker report = lead's input: verify key claims against the source; never paste raw dumps into replies or docs
- A brief that folds findings into a doc, model, or plan carries the four lines of [edit-reduce-add](edit-reduce-add.md#fold-findings). Lead runs `growth-check.sh` after each fold, before the next; growth without a stated reason → reject
- Brief each worker with: goal, scope, constraints, report shape, box, and overrun log path (no path → an overrun goes unlogged)
- Read-only agent types (`Explore`, `Plan`) have no Write or Edit: never brief them to write a report or overrun log. Brief them to return both inline. Need a file → a write-capable type (`general-purpose`) at `fast`, or the lead writes it
- MCP search briefs name slim fields and a page limit (e.g. `responseFields`, `maxResults`) so one result fits the tool output
- A brief never mandates a full clean build or suite for a docs, merge-only, or test-deletion step; it names checks by diff kind ([implement §Budget](../development/build/implement/implement.md#budget))

## Time box

A box is instrumentation: it flags slow or bad parts of the system. Never a reason to stop early or cut scope.

| Tier | Expected wall time |
|---|---|
| `fast` | 5 min |
| `standard` | 10 min |
| `smart` | 15 min |

- Box hit: never stop, never cut scope. Append `<UTC> · <step> · <minutes> · <cause>` to `/tmp/pir-<topic>/overruns.md` (or the brief's log path), then keep going
- A step over ~5 min logs its own line
- `<minutes>` comes from `shared/time-box.sh` or the harness duration; never an estimate or hand arithmetic. Worker: first tool call of every brief, a resume included, is `shared/time-box.sh start <log> <step>` (before reading the plan or sources; a resume's old stamp is stale). Overrun: `shared/time-box.sh end <log> <step> <cause>`. No stamp → `Not verified`. Lead: a figure far from the harness duration → `end … --harness <seconds>`
- Cause: a short free word for where the time went, e.g. slow tool, full suite, wait, retry, missing doc, permission prompt, env setup
- Worker: at box hit, also send the line to the lead at once (host message, e.g. SendMessage to `main`; no messaging → log only). Never wait for the final report. The report lists each overrun line
- Lead: on an overrun line, start `learn` at once as a background agent (`standard`, `high`) given the line, the transcript path when known, and the run log. Never wait on it; never block the next phase
- `learn` treats each cause as a root-cause candidate (script, doc, allow-list, or skill step) and returns (1) a system fix, committed as usual, and (2) a live correction for the running worker, "stop X, do Y" or "none"
- Lead relays the correction to that worker at once. It changes method, not scope, so it is allowed under "never grow a running worker's job". The worker applies it at its next step and says so in the report
- Only hard stop: the context checkpoint ([context-window](context-window.md))
