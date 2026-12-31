Date: 2026-12-31
Supersedes: docs/2026-12-31-ai-factory-hourly-runner.md

# AI-factory hourly runner

As of 2026-12-31. Design only. Generic pack runner. Host names, product ids, and first-repo identity stay out of this file.

## Goal

Self-hosted Linux VPS, Docker, host cron hourly. Deterministic tick reads each opted-in checklist and exits when nothing is due. Due items run cheap checks, admit findings on the existing intake queue, consult a prior-work ledger, then spawn at most one cloud coding agent per fingerprint. Each agent runs align-to-monitor so the existing risk gate, auto-merge, deploy, and PROD monitor apply.

Non-goals: hosted forge CI cron for private repos; inbound ports; edits to a co-hosted reverse proxy or other compose projects; a second signal contract; blind relaunch of a fingerprint that already has work.

## Placement

| Piece | Where |
| --- | --- |
| Runner, checks, compose, health, update | This pack (`development/intake/` callers) |
| Checklist / overrides | Consumer `.ai/factory/checklist.json`, optional `.ai/factory/overrides.json` |
| Stack paths / intake config | `.ai/stack-paths.json` ([stack-paths](../shared/stack-paths.md)); `.ai/intake/config.json` ([pull adapters](../development/intake/references/pull-adapters.md)) |
| Last-run, caps, kill, ledger | Host state dir owned by the runner Unix user; never committed |
| Secrets | Root-readable env file per repo (`0600`) |

Checklist item: `id`, `check` (`tracker` \| `vuln` \| `logs` \| `feeds`), `tag` (`hourly` \| `daily@HH` \| `weekly@<day>` \| `monthly@<day>`). Overrides: `level` (`active` \| `maintenance` \| `quiet`), caps, adapter commands. Missing checklist → skip repo.

Last-run JSON per repo: `items.<id>.last_run`. Global: cap counters plus `kill`. Levels: `active` uses tags as written; `maintenance` treats `hourly` as `daily@00`; `quiet` runs only weekly and monthly tags. Daily caps (UTC) global and per repo: PRs opened and agent spend. Kill file or `FACTORY_KILL=1` → report and exit.

## Checks and admit

Reuse pack exporters and the [signals contract](../development/intake/references/sub-intake.md). `tracker`: task-tracker API delta since `last_run`. `vuln`: `detect-advisories.mjs`. `logs`: `detect-window.mjs`. `feeds`: `intake-run.mjs`. Admit via `signal.mjs` → `.ai/intake/signals.jsonl`. Fingerprint: [glossary](glossary.md#fingerprint). Poll only; push and webhooks stay future work.

## Prior-work ledger

Deterministic. Key: finding fingerprint. Lives under the host state dir: append-only `ledger/<repo-id>.jsonl` plus compacted `ledger/<repo-id>.index.json` (one row per fingerprint). Never committed.

Index row: `fingerprint`, `agent_id`, `pr`, `status` (`queued` \| `in-flight` \| `pr-open` \| `merged` \| `deployed` \| `recurred` \| `escalated`), `attempts`, `related[]`, `signature`, `paths[]`, `tracker_id`, timestamps (`queued_at`, `launched_at`, `pr_at`, `merged_at`, `deployed_at`, `recurred_at`, `escalated_at`), `evidence[]`.

Append line: same keys plus `at` and `event` (`admit` \| `skip` \| `launch` \| `follow-up` \| `status` \| `escalate` \| `clear`). Compact after each tick: replay the log into the index.

Relatedness (any one match): same SPACE-normalized signature (`source` + title); same file/path, or both paths under the same `.ai/stack-paths.json` area; same tracker item id. Related fingerprints are stored on both rows.

## Pre-launch gate

Runs after admit, before spawn. Dry-run (`FACTORY_MODE=report`) records the gate verdict and opens nothing.

| Verdict | When | Tick does |
| --- | --- | --- |
| skip-active | Status `queued`, `in-flight`, or `pr-open`, or an open PR for that fingerprint | No spawn. Append evidence. Follow up that agent or PR when the platform allows |
| wait-deploy | Status `merged`, deploy not observed | No spawn. Leave queued evidence |
| relaunch-once | Status `deployed` and the finding appears after `deployed_at` | One `recurred` run. Prompt carries ledger history plus PR and diff links. `attempts` += 1 |
| escalate | Status `recurred` and the finding appears again | Write owner report or tracker task. Set `escalated`. No auto-spawn until a `clear` event |
| launch | No blocking row, under caps, kill off | Spawn one agent. Status `queued` then `in-flight` |

Related but different fingerprint: still launch, and pass the related rows into the prompt.

## Agent step 0

Spawn prompt, before align: search the ledger, open and closed PRs, default-branch commits since the related row's last timestamp (else since `last_run`), and the task tracker for related work. Attach that history to context. PR body includes **Related prior work**: each item and which relatedness rule matched.

## Components

```mermaid
flowchart LR
  cron[Host cron hourly] --> tick[Tick script]
  tick --> checks[Deterministic checks]
  checks --> queue[signals.jsonl]
  queue --> gate[Pre-launch gate]
  gate --> ledger[Host ledger]
  gate --> spawn[Cloud-agent API]
  spawn --> step0[Agent step 0]
  step0 --> chain[align-to-monitor]
```

## One hourly tick

1. Cron starts the tick as the dedicated Unix user in the runner compose project.
2. Kill on → report, exit.
3. Per opted-in repo: load checklist, overrides, env, last-run, ledger index.
4. Nothing due after level multiply → next repo. All idle → exit.
5. Run due checks. API fail → keep that item `last_run`; continue.
6. Admit signals. For each fingerprint: apply the pre-launch gate; append ledger events.
7. Compact the index. Write last-run and caps. Rotate logs. Update health stamp.

## Tokens (minimum)

| Secret | Minimum scope |
| --- | --- |
| `FORGE_TOKEN` | Read contents, metadata, pull requests, and default-branch commits for that repo |
| `TRACKER_TOKEN` | Read tasks changed since a timestamp; create an escalate task when configured |
| `LOG_TOKEN` | Read PROD error logs for that app |
| `HEALTH_TOKEN` | Read health or error export when logs need a second credential |
| `AGENT_TOKEN` | Create runs on that repo; send a follow-up when the platform allows |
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
| Active agent or open PR | Skip spawn; append evidence; follow up if allowed |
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

## Open questions

- Numeric global and per-repo PR and spend caps
- Confirm `maintenance` / `quiet` multipliers
- Tracker adapter env keys; escalate as report file vs tracker task
- Timezone for `daily@HH` (proposal: UTC)
- Unattended spawn vs interactive request yes (proposal: admitted signal is the request)
- How deploy is observed (`deployed_at` writer: monitor stamp vs forge deployment)
- Follow-up API when the platform cannot message an in-flight agent
- Who writes ledger `clear` after escalate
- State and ledger backup off-host
- Webhook receiver later: still no new public port
