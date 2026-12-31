Date: 2026-12-31

# AI-factory hourly runner

As of 2026-12-31. Design only. Generic pack runner. Host names, product ids, and first-repo identity stay out of this file.

## Goal

Self-hosted Linux VPS, Docker, host cron hourly. Deterministic tick reads each opted-in checklist and exits when nothing is due. Due items run cheap checks, admit findings on the existing intake queue, consult a prior-work ledger, check liveness of any prior fixer, then spawn at most one live cloud coding agent per fingerprint. Each agent runs align-to-monitor so the existing risk gate, auto-merge, deploy, and PROD monitor apply.

Non-goals: hosted forge CI cron for private repos; inbound ports; edits to a co-hosted reverse proxy or other compose projects; a second signal contract; treating a dead or stalled fixer as handled.

## Placement

| Piece | Where |
| --- | --- |
| Runner, checks, compose, health, update | This pack (`development/intake/` callers) |
| Checklist / overrides | Consumer `.ai/factory/checklist.json`, optional `.ai/factory/overrides.json` |
| Stack paths / intake config | `.ai/stack-paths.json` ([stack-paths](../shared/stack-paths.md)); `.ai/intake/config.json` ([pull adapters](../development/intake/references/pull-adapters.md)) |
| Last-run, caps, kill, ledger, summaries | Host state dir owned by the runner Unix user; never committed |
| Secrets | Root-readable env file per repo (`0600`) |

Checklist item: `id`, `check` (`tracker` \| `vuln` \| `logs` \| `feeds`), `tag` (`hourly` \| `daily@HH` \| `weekly@<day>` \| `monthly@<day>`). Overrides: `level`, caps, adapter commands, `ledger_retain_days` (default 30), `stale_hours` per level (default 4). Missing checklist → skip repo.

Last-run JSON per repo: `items.<id>.last_run`. Global: cap counters plus `kill`. Levels: `active` uses tags as written; `maintenance` treats `hourly` as `daily@00`; `quiet` runs only weekly and monthly tags. Daily caps (UTC) global and per repo: PRs opened and agent spend. Kill file or `FACTORY_KILL=1` → report and exit.

## Checks and admit

Reuse pack exporters and the [signals contract](../development/intake/references/sub-intake.md). `tracker`: task-tracker API delta since `last_run`. `vuln`: `detect-advisories.mjs`. `logs`: `detect-window.mjs`. `feeds`: `intake-run.mjs`. Admit via `signal.mjs` → `.ai/intake/signals.jsonl`. Fingerprint: [glossary](glossary.md#fingerprint). Poll only; push and webhooks stay future work.

## Prior-work ledger

Deterministic. Key: finding fingerprint. Host state dir, never committed:

| File | Role |
| --- | --- |
| `ledger/<repo-id>.jsonl` | Append-only events |
| `ledger/<repo-id>.index.json` | Compacted live row per fingerprint |
| `ledger/<repo-id>.summary.json` | Compact related-history row per fingerprint |

Index row: `fingerprint`, `agent_id`, `branch`, `pr`, `status` (`queued` \| `in-flight` \| `pr-open` \| `stalled` \| `merged` \| `deployed` \| `recurred` \| `escalated` \| `superseded`), `attempts`, `related[]`, `signature`, `paths[]`, `tracker_id`, `last_progress_at`, timestamps (`queued_at`, `launched_at`, `pr_at`, `merged_at`, `deployed_at`, `recurred_at`, `escalated_at`, `superseded_at`), `evidence[]`.

Append line: same keys plus `at` and `event` (`admit` \| `skip` \| `launch` \| `follow-up` \| `status` \| `relaunch` \| `escalate` \| `clear` \| `prune`). Compact after each tick.

Relatedness (any one match): same SPACE-normalized signature (`source` + title); same file/path, or both paths under the same `.ai/stack-paths.json` area; same tracker item id. Related fingerprints are stored on both rows.

Retention: prune resolved index and log detail after `ledger_retain_days` (default 30). Resolved: `deployed`, `escalated` after `clear`, `superseded`. Summary row kept: `fingerprint`, `first_seen`, `last_seen`, `attempts`, `prs[]`, `outcome`, `related[]`. Bound: one summary row per fingerprint; file cap 4096 rows or 512 KiB; evict oldest `last_seen`. Related-history lookups read the summary when detail is gone.

## Liveness and staleness

Before skip-active: read platform run status, last activity time, PR `updated_at`, and CI. Progress: agent activity, a commit on the fixer branch, or a PR update.

| Live state | Gate treats as |
| --- | --- |
| Running or PR open, progress inside `stale_hours` | Handled. Skip |
| Finished with no PR, errored, or missing run | Not handled. Relaunch |
| `in-flight` or `pr-open`, finding recurs, no progress for `stale_hours` (default 4, per level) | Stale. Set `stalled`, relaunch |

Relaunch attaches ledger history plus branch, PR, or transcript link, and any partial work. Old row → `superseded`. Counts toward `attempts` and caps.

## Pre-launch gate

Runs after admit, before spawn. Dry-run (`FACTORY_MODE=report`) records the verdict and opens nothing.

| Verdict | When | Tick does |
| --- | --- | --- |
| skip-active | Live fixer or open PR with progress inside the window | No spawn. Append evidence. Follow up that agent or PR when the platform allows |
| wait-deploy | Status `merged`, deploy not observed | No spawn. Leave queued evidence |
| relaunch-dead | Prior fixer finished with no PR, errored, or missing | Supersede old row. Relaunch with branch, PR, or transcript link |
| relaunch-stale | Recurs while `in-flight` or `pr-open` and no progress for `stale_hours` | Mark `stalled`, supersede, relaunch with history and partial work |
| relaunch-once | Status `deployed` and the finding appears after `deployed_at` | One `recurred` run. Prompt carries history plus PR and diff links. `attempts` += 1 |
| escalate | Status `recurred` and the finding appears again | Owner report or tracker task. Set `escalated`. No auto-spawn until `clear` |
| launch | No blocking live row, under caps, kill off | Spawn one agent. Status `queued` then `in-flight` |

Related but different fingerprint: still launch, and pass related index or summary rows into the prompt.

## Agent step 0

Spawn prompt, before align: search the ledger index and summary, open and closed PRs, default-branch commits since the related row's last timestamp (else since `last_run`), and the task tracker. Attach that history. PR body includes **Related prior work**: each item and which relatedness rule matched.

## Components

```mermaid
flowchart LR
  cron[Host cron hourly] --> tick[Tick script]
  tick --> checks[Deterministic checks]
  checks --> queue[signals.jsonl]
  queue --> live[Liveness check]
  live --> gate[Pre-launch gate]
  gate --> ledger[Host ledger]
  gate --> spawn[Cloud-agent API]
  spawn --> step0[Agent step 0]
  step0 --> chain[align-to-monitor]
```

## One hourly tick

1. Cron starts the tick as the dedicated Unix user in the runner compose project.
2. Kill on → report, exit.
3. Per opted-in repo: load checklist, overrides, env, last-run, ledger index, summary.
4. Nothing due after level multiply → next repo. All idle → prune, then exit.
5. Run due checks. API fail → keep that item `last_run`; continue.
6. Admit signals. For each fingerprint: liveness check, pre-launch gate, append ledger events.
7. Compact index and summary. Prune resolved detail past retain days. Write last-run and caps. Rotate logs. Update health stamp.

## Tokens (minimum)

| Secret | Minimum scope |
| --- | --- |
| `FORGE_TOKEN` | Read contents, metadata, pull requests, PR update time, CI, and default-branch commits for that repo |
| `TRACKER_TOKEN` | Read tasks changed since a timestamp; create an escalate task when configured |
| `LOG_TOKEN` | Read PROD error logs for that app |
| `HEALTH_TOKEN` | Read health or error export when logs need a second credential |
| `AGENT_TOKEN` | Create runs; read run status and last activity; follow up when the platform allows |
| Advisory / registry | None when public; else read-only audit via the consumer command |

Runner forge token stays read-only. Spawned agents use platform credentials to open PRs.

## Isolation

Separate compose project. Dedicated Unix user. No published ports; outbound only. Do not join other compose networks, bind host `80`/`443`, or edit the reverse proxy. JSON logs under the state dir; host logrotate. Health: last tick age under two hours. Update: compose pins a git ref of this pack; recreate only this project.

Verify before: listen sockets, compose projects, containers, reverse-proxy config hash. After: same snapshot except the runner project; no new LISTEN; other containers up; proxy still serves its ports.

## Failure modes

| Case | Behavior |
| --- | --- |
| API down | Skip that check; keep `last_run`; log; continue |
| Cap hit | No spawn; queue holds findings; report |
| Duplicate finding | Queue fingerprint update; gate uses the ledger |
| Live agent or open PR | Skip spawn; append evidence; follow up if allowed |
| Stalled agent | No progress past `stale_hours` → `stalled`, supersede, relaunch with partial work |
| Dead agent | Finished with no PR, errored, or missing → supersede, relaunch with branch or transcript |
| Stale PR | Open PR with no update or CI progress past the window → same as stalled |
| Pruned history | Detail gone; step 0 and relatedness use the summary row |
| Merged, not deployed | Wait; no spawn |
| Recurs after deploy | One relaunch with history, PR, and diff links |
| Recurs after that relaunch | Escalate to owner; stop auto-spawn until cleared |
| Related prior work | Launch allowed; step 0 attaches history |
| Kill on | No checks, no spawn |
| Checklist missing or invalid | Skip repo; log; continue |

## Rollout

1. Isolated install. `FACTORY_MODE=report` for one day. No agents, no PRs.
2. Review the report. One repo live with low caps.
3. Add repos only after isolation snapshots still match.

## Path to full auto-merge

Owner direction: the factory eventually auto-merges every risk class. Current gates stay unchanged until the owner widens them. Widening is an explicit owner decision recorded in that repo's rules ([merge-policy](../repo/ai-risk/rules/merge-policy.md), [risk-tiers](../repo/ai-risk/rules/risk-tiers.md)). Chat, a green check, or this design does not widen a gate. Policy edits are high-tier and land in their own PR.

A class earns auto-merge only after all of these hold for that class:

| Earn | Rule |
| --- | --- |
| Track record | `N` merges in that class, zero reverts, zero fingerprint recurrences, over a named window |
| Stronger proof | Low: CI plus verify-change proof. Medium: contract and e2e tests. High: isolated database preview branch with migrations applied and tests run, plus canary or staged deploy |
| Backstop | PROD monitor with auto-revert armed before the class may auto-merge |

Still missing today:

| Class | Missing |
| --- | --- |
| Medium | Track-record counter; required contract and e2e proof; `risk_tolerance` and profile still block unattended medium merge; PROD auto-revert not a merge prerequisite |
| High | Isolated preview-branch migrate-and-test; canary or staged deploy; written rollback plus auto-revert; never-auto-merge paths (schema, auth, workflows, hooks, secrets, agent rules) still need an owner rule change |

Until those land and the owner records the widen, low-risk follows each repo's current auto-merge rules; medium and high open PRs and wait. Existing risk gate, approval, deploy, and monitor stay as they are. Widening comes from the owner; the [one-way risk ratchet](#one-way-risk-ratchet) only tightens.

## One-way risk ratchet

Append-only restrictions raise the floor for matched surfaces. Classifier logic and the validator live in this pack; each consumer keeps its own files under `.ai/risk/restrictions/<YYYY-MM-DD>-<slug>.yml`. Example: a large table can force `min_risk: high` for that table while other tables still auto-merge under current rules.

| Field | Rule |
| --- | --- |
| `min_risk` | `medium` or `high` only |
| Matchers | Path glob, DB table or column, edge or server function, and similar |
| `reason` | Why the floor rose |
| `source` / evidence | Link to the ledger fingerprint, monitor report, or revert |

Schema guard: fields may only raise risk. No `allow`, `exempt`, or lower fields. The pack validator rejects unknown fields, any lowering, and edits to an existing restriction file. CI runs the validator.

| Diff shape | Risk |
| --- | --- |
| PR only adds new restriction files | Low; follows current auto-merge |
| Modify or delete an existing restriction | High |
| Change classifier or ratchet code in this pack | High |

Factory hook: a PROD monitor failure, an auto-revert, or a recurring previous-fix-failed finding makes the agent open a PR that only adds a restriction file (low risk, auto-merges when the consumer allows). The file's evidence links the ledger fingerprint. The factory tightens itself; it never widens.

## Open questions

- Numeric global and per-repo PR and spend caps
- Confirm `maintenance` / `quiet` multipliers and per-level `stale_hours`
- Confirm `ledger_retain_days` and summary cap (proposal: 30 days, 4096 rows or 512 KiB)
- Tracker adapter env keys; escalate as report file vs tracker task
- Timezone for `daily@HH` (proposal: UTC)
- Unattended spawn vs interactive request yes (proposal: admitted signal is the request)
- How deploy is observed (`deployed_at` writer: monitor stamp vs forge deployment)
- Follow-up API when the platform cannot message an in-flight agent
- Who writes ledger `clear` after escalate
- State, ledger, and summary backup off-host
- Webhook receiver later: still no new public port
- Auto-merge earn numbers: `N`, window length, and which class widens first
- Restriction matcher vocabulary and how the classifier folds them into path tiers
