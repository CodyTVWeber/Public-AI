# Delegate work

A change runs [change-pipeline](change-pipeline.md). Inside that line, the lead does not implement. Plan, then hand off.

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
- One long-lived worker per stream: resume it for the next step of that same stream, never a fresh one per step. Unrelated work, including from another caller, starts another worker and does not resume this one or retarget its branch. Several independent tasks → one worker each, in parallel, never serialized. New scope while a worker runs → a new parallel worker or the next brief, never a grown job
- A collector handing off to an implementer passes the raw verbatim context and any downloaded or transcribed asset. Do not interpret or summarize that detail away
- Parallel workers only when scopes are disjoint and independent: files, ports, and shared caches. Builds that write a shared cache (`mvn install` into `~/.m2`) run one at a time; use `package` or `verify`, or a per-worker `-Dmaven.repo.local`
- CPU is shared too: at most 2 workers run a suite, build, or `repo/run-all.sh` at once (each defaults to one job per CPU); the rest run only the tests their files touch. `uptime` 1-minute load above the CPU count → wait or lower `RUN_ALL_JOBS`
- Worker report = lead's input: verify key claims against the source; never paste raw dumps into replies or docs. Filter answered asks before relay ([bias-to-action](bias-to-action.md#ask-only-on-a-real-blocker))
- Brief each worker with: goal, scope, constraints, report shape, box, and overrun log path (no path → an overrun goes unlogged). A brief that folds findings into a doc, model, or plan carries the four lines of [edit-reduce-add](edit-reduce-add.md#fold-findings); lead runs `growth-check.sh` after each fold, and growth without a stated reason → reject
- A brief for a local multi-service build or run links [local-stack](local-stack.md) and names the stack directory
- A brief never mandates a full clean build or suite for a docs, merge-only, or test-deletion step; it names checks by diff kind ([implement §Budget](../development/build/implement/implement.md#budget))
- Read-only agent types (`Explore`, `Plan`) have no Write or Edit: never brief them to write a report or overrun log. Brief them to return both inline. Need a file → a write-capable type (`general-purpose`) at `fast`, or the lead writes it
- MCP search briefs name slim fields and a page limit (e.g. `responseFields`, `maxResults`) so one result fits the tool output

## Low-urgency delivery

- Low urgency items (messages across bots, one-off notices, status updates, check-ins): queue them (send without waking the receiving bot) so they land when that bot wakes. Never wake a bot only for a low-urgency one-off or check-in
- Low urgency and very high importance: do not queue; send so the bot wakes
- Low urgency and anything below very high importance: queue

## Time box

A box is instrumentation: it flags slow or bad parts of the system. Never a reason to stop early or cut scope. Expected wall time: `fast` 5 min · `standard` 10 min · `smart` 15 min.

- Box hit, or any step over ~5 min: never stop, never cut scope. Log `<UTC> · <step> · <minutes> · <cause>` to `/tmp/pir-<topic>/overruns.md` (or the brief's log path), then keep going
- Worker: first tool call of every brief, a resume included, is `shared/time-box.sh start <log> <step>`; at overrun, `time-box.sh end` (`shared/time-box.sh --help` holds the minutes, stamp, and cause rules; never an estimate or hand arithmetic). At box hit, also send the line to the lead at once (host message, e.g. SendMessage to `main`; no messaging → log only); the report lists each overrun line
- Lead: on an overrun line, start `learn` at once as a background agent (`standard`, `high`) given the line, the transcript path when known, and the run log; never wait on it, never block the next phase. `learn` treats each cause as a root-cause candidate (script, doc, allow-list, or skill step) and returns (1) a system fix, committed as usual, and (2) a live correction for the running worker, "stop X, do Y" or "none". Lead relays it at once: it changes method, not scope, so it is allowed under "never grow a job"; the worker applies it at its next step and says so in the report
- Only hard stop: the context checkpoint ([context-window](context-window.md))
