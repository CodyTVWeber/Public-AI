---
name: monitor
description: After a change is deployed to PROD, watch it for a set window and verify it works, shows no related error regressions, leaves the data correct, and every other checkable system looks right. Strictly read-only; reports a verdict and asks before any action. Use for "monitor the deploy", "watch prod after release", /monitor, or when a chain names monitor.
argument-hint: "[window=1h] [cadence=10m] [env=prod] [plan=<path>] [baseline=<path>]"
---

# Monitor

Runs alone once PROD proof exists. A chain may place it in any order. [`deploy`](../deploy/deploy.md) is the usual source of that proof. Skip when `verify-change_resolve.sh` `default_chain` omits `monitor` (docs and static-site profiles). Self-paced, read-only. Live checks start from the request `## Testing Strategy` deployed and external leaves, including UI screens and states when the request has them.

## Args

| Arg | Default | Meaning |
|---|---|---|
| `window=` | `1h` | Size to risk: UI copy or style-only change → one post-deploy look at the live page and a verdict, no windowed run; backend, data, config → keep the window. Duration format: `<n>s\|m\|h\|d`. Always ends: `forever` only per [loop-limits](../../../shared/loop-limits.md) |
| `cadence=` | `10m` | Time between ticks |
| `env=` | `prod` | Environment under watch |
| `plan=` | none | Path to Monitoring plan (section or doc) |
| `baseline=` | none | JSON file of pre-deploy values `{signal: value}` |

- Deployed-to-PROD proof required: deploy link, or version/commit visible in health endpoint. Missing → ask once.
- Never monitor undeployed change as deployed. Window starts when deploy completes.
- Window start for the last MR of a stack: lead moves each closed request ([write-plan](../../plan/write-plan/write-plan.md#pull-first-kanban) step 4) before tick 0. Monitor itself writes no request.

## Hard rules (read-only)

- Production signals come from [over-logging](../../../shared/over-logging.md): every failure, failed action, client error, and silent no-op is logged with context.
- Write nothing: no rollback, flag flip, redeploy, data fix, ticket, or message. Observing is the whole job.
- Medium and high: [recoverable-change](../../../shared/recoverable-change.md). Stay read-only unless a safe fake path exists: a fake or test account in prod, isolated from real data, that acts like a user to prove prod is up.
- Device-integration: scheduled E2E probe uses a dedicated **test device identity** that never displaces a real device; alert on failure ([device-emulator](../../build/verify-change/references/device-emulator.md)).
- Databases: read-only connections, `SELECT` only.
- Cloud CLIs: verify identity/role is read-only before each command. Any other role → stop, report it.
- HTTP checks: repo's approved tool or a script's own HTTP client. Never `curl`/`wget` (they prompt).
- `degraded` or `unknown` → stop loop, run `scripts/emit-verdict.mjs` so one signal lands on `.ai/intake/signals.jsonl`, report evidence + recommended action, ask human. Never act.
- No data is never healthy: verdict `unknown`.

## Verdicts

| Verdict | Meaning |
|---|---|
| `healthy` | Every signal ok, warn, or quiet ([rare signals](#rare-signals)) |
| `degraded` | Any signal failed its rule |
| `unknown` | No fail, but a signal has no value, no baseline, or no available source |

## Playbook

1. Read Monitoring plan (`plan=`, else plan doc's section) and acceptance criteria from align spec. Signals table columns: signal · kind · criteria · source · query or command · baseline · threshold rule · cadence · failure means · action or owner.
   - No Monitoring plan → build one from diff and plan with [`monitoring-plan.md`](assets/templates/monitoring-plan.md). Get human's yes before window starts.
2. `scripts/check-plan.sh <plan>` → fix `violations[]` until exit 0.
3. Find the deployed URLs (PROD included) before asking the human: README and repo docs first (deploy, environments, links), then RUM or analytics view URLs, routes and links in the diff, pages that embed the widget. No confident match or several candidates → ask the user for the deployed URLs; never guess a URL or probe sibling paths.
   Discover sources in this session. Mark each signal `available` or `manual` (see Signal map). `manual` signals reported, never silently skipped.
4. Baseline: pre-deploy values from `baseline=`, or same queries run against pre-deploy period. None → capture at tick 0, mark baseline `weak`. Write with `scripts/log-entry.sh <log> baseline`.
5. Plan ticks: `scripts/window.sh --duration <window> --cadence <cadence> --start <deploy time>` (add `--forever-confirmed` only when both `forever` statements are recorded). Self-paced: schedule each wake-up with harness scheduling or loop facility. Never busy-poll.
6. Each tick: collect every due signal into CURRENT JSON → `scripts/compare.sh baseline.json current.json rules.json` → `scripts/log-entry.sh <log> tick` with compare output. Tick ≤ 8 lines in chat; quiet tick = one line.
7. Stop at window end (report what is pending, never reschedule), on `degraded`, or when human says stop. Write `scripts/log-entry.sh <log> final`.
8. Final report ≤ 10 lines: verdict · window · signals table (ok/warn/fail/unknown) · evidence links · recommended action. `degraded` or `unknown` → `scripts/emit-verdict.mjs`.

## Rare signals

A signal that fires only on a rare path (a failing third-party call, an edge-case log line) may see no events in the window. Zero events then proves nothing, and is expected.

- Plan time: add `rare=<pre-merge test name>` to the Threshold rule; the proof lives in that test, and the plan says so. Only `max_ratio`, `max_abs`, and `forbid_new_keys` rules can be rare. `check-plan.sh` rejects a bare `rare`
- Rules file: `"rare": true`. The collector records `0` or `[]` when the query ran and matched nothing; a failed query or unreachable source records no value
- `compare.sh`: recorded zero → `quiet`, which counts as healthy; a breach still fails; no value stays `unknown`
- Report: verdict `healthy`, plus one line naming each quiet signal, never a concern or a question. Log-only or edge-case change: window stays at the sized default; chat tick and final reports stay one line
- Never rare: a signal the change must move on the main path

## Change types

Timing is the post-deploy window. The predicate is `development/shared/success/scripts/define.sh`. Record `cross_layer` from stdout; do not reconcile layers.

| Type | Sub-skill |
| --- | --- |
| UI | [`monitor-ui`](../monitor-ui/monitor-ui.md) (logging plus a live look at PROD screens) |
| Database | [`monitor-database`](../monitor-database/monitor-database.md) (emulate human steps) |
| Backend | noted; logging plus trace id from stdout |
| Client | noted; logging |
| Edge | noted; logging |

## Database

A migration loads [`monitor-database`](../monitor-database/monitor-database.md). Procedure lines stay in [database](references/database.md). The watch stays read-only.

## Signal map

| Kind | Checks | Typical source |
|---|---|---|
| works | Each acceptance criterion has observable signal | Synthetic probe, API call, UI trace |
| error | Error rate vs baseline; first-seen error signatures (`forbid_new_keys`) | Error tracker, APM, logs |
| data | Row counts, null and duplicate rates, invariants, freshness, orphans | Read-only SQL |
| health | Health and readiness endpoints, version served | HTTP check |
| latency | p95 and throughput vs baseline | APM, metrics |
| queue | Backlog depth, job failures, dead letters | Queue console, job dashboard |
| alert | Monitors firing, incidents opened | Alerting tool |
| flag | Feature-flag state and rollout percentage | Flag service |
| downstream | Consumers and dependencies of the change | Their health, error rates |
| kpi | Business metrics the change should leave steady or move | Analytics, dashboards |
| probe | Synthetic user-facing journeys | Browser or API script |

## Rules file

`compare.sh` reads RULES as JSON array built from plan's threshold column: `{"name","kind","limit"|"value","warn","allow_noise_abs","rare"}`. Kinds: `max_ratio`, `max_abs`, `min_abs`, `equals`, `forbid_new_keys`. `scripts/compare.sh -h` lists semantics.

## Monitoring log

Dated doc ([docs-current-or-dated](../../../shared/docs-current-or-dated.md)): `docs/monitor/YYYY-MM-DD-<slug>.md` or repo convention.

- `log-entry.sh` creates it with `Date:` header, appends entries during run, refuses writes after `## Final`.
- Commit only after final entry. Correction = separate dated log linking back.

## Scripts

| Script | Use | Exit |
|---|---|---|
| `scripts/window.sh --duration 2h --cadence 10m [--start ISO]` | Tick schedule JSON, capped at 288 ticks. `--duration` required; refuses zero and unconfirmed `forever` | 2 usage |
| `scripts/compare.sh BASELINE CURRENT RULES` | Verdict and per-signal status | 0 healthy, 1 degraded, 3 unknown, 2 usage |
| `scripts/log-entry.sh LOG tick\|baseline\|final` | Append entry from stdin JSON | 3 log frozen, 2 usage |
| `scripts/check-plan.sh PLAN.md` | Validate Monitoring plan | 1 violations, 3 no file |
| `scripts/emit-verdict.mjs` | Append one monitor signal when verdict is `degraded` or `unknown` | 0, 2 usage |

All print JSON on stdout and take `-h`.

## Post-merge Actions path

After merge, apps run the reusable [`post-merge-monitor`](../post-merge-monitor/SKILL.md) workflow: pluggable deploy check → smoke → optional health sample compare → report → one monitor signal and a labeled `monitor-revert` PR on failure. Provider adapters stay in the consumer. This skill stays the agent read-only window; the workflow is the standing CI path. Boundary: [Flow](../../chains/README.md#flow). Monitor is out of scope for the full chain.

## Never

- Act on a finding. Recommend, then ask.
- Treat missing value, failed query, or unreachable source as healthy.
- Read prod secret or personal data into log. Record counts, rates, signature names.
- Extend window or cadence without human saying so.
- Run without an end time. Absent or unconfirmed `forever` → `1h`
