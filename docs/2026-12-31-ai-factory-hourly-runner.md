Date: 2026-12-31

# AI-factory hourly runner

As of 2026-12-31. Design only. Generic pack runner for opted-in consumer repos. Host names, product ids, and first-repo identity stay out of this file.

## Goal

A self-hosted Linux VPS runs Docker. Host cron fires hourly. A deterministic script reads each opted-in repo checklist and exits when nothing is due. Due items run cheap checks, admit findings on the existing intake queue, and spawn one cloud coding agent per new fingerprint. Each agent runs that repo's align-to-monitor chain so the existing risk gate, auto-merge, deploy, and PROD monitor apply.

Non-goals: hosted forge CI cron for private repos; inbound ports; edits to a co-hosted reverse proxy or other compose projects; a second signal contract.

## Placement

| Piece | Where |
| --- | --- |
| Runner, checks, compose, health, update | This pack (`development/intake/` callers; no copy into consumers) |
| Checklist | Consumer `.ai/factory/checklist.json` |
| Overrides | Consumer `.ai/factory/overrides.json` (optional) |
| Stack paths | Consumer `.ai/stack-paths.json` ([stack-paths](../shared/stack-paths.md)) |
| Intake config | Consumer `.ai/intake/config.json` ([pull adapters](../development/intake/references/pull-adapters.md)) |
| Last-run + spend + spawn ledger | Host state dir owned by the runner Unix user; never committed |
| Secrets | Root-readable env file per repo (`0600`), sourced only by that repo's tick |

Checklist item: `id`, `check` (`tracker` \| `vuln` \| `logs` \| `feeds`), `tag` (`hourly` \| `daily@HH` \| `weekly@<day>` \| `monthly@<day>`). Optional `enabled`. Overrides may set `level` (`active` \| `maintenance` \| `quiet`), per-repo caps, and adapter commands. Missing checklist → repo skipped.

State JSON per repo: `items.<id>.last_run` (ISO), `spawned.<fingerprint>` (`agent`, `at`, `status`), `day` (`date`, `prs`, `spend`). Global file: same cap counters plus `kill` (`on` \| `off`).

## Cadence, caps, kill

Host cron is always hourly. Level multiplies due-ness: `active` uses the tag as written; `maintenance` treats `hourly` as `daily@00` and leaves slower tags; `quiet` runs only `weekly@*` and `monthly@*`. Tracker stays on the checklist; under `quiet` it waits for the weekly tag.

Daily caps (UTC day) apply global and per repo: PRs opened and agent spend. Cap hit → no spawn; findings stay on the queue. Kill switch file or env `FACTORY_KILL=1` → tick writes a report and exits before checks.

## Checks

Reuse pack exporters and the [signals contract](../development/intake/references/sub-intake.md). Do not duplicate detectors.

| Check | Does |
| --- | --- |
| `tracker` | Task-tracker API delta since `last_run`. Each changed item → signal (`source` `tracker`, `tier` `pull`) |
| `vuln` | Advisory feed → `detect-advisories.mjs` |
| `logs` | PROD error window → `detect-window.mjs` (`--production-read` from overrides) |
| `feeds` | `intake-run.mjs` with consumer intake config (vuln, deps, logs, perf, clean-code as listed) |

Admit path: `signal.mjs` / `check-signal.mjs` → `.ai/intake/signals.jsonl`. Fingerprint: [glossary](glossary.md#fingerprint). Push and webhooks stay future work; this design polls.

## Spawn

One cloud coding agent per new fingerprint with no in-flight or open-PR ledger row. Prompt: admitted signal plus that repo's align-to-monitor chain. Dry-run (`FACTORY_MODE=report`) writes the would-spawn list and opens nothing. Dedupe: queue fingerprint update plus ledger skip.

## Components

```mermaid
flowchart LR
  cron[Host cron hourly] --> tick[Tick script]
  tick --> list[Consumer checklist]
  tick --> state[Host state]
  tick --> checks[Deterministic checks]
  checks --> queue[signals.jsonl]
  queue --> spawn[Cloud-agent API]
  spawn --> chain[align-to-monitor]
  env[Per-repo env file] --> tick
  kill[Kill switch] --> tick
```

## One hourly tick

1. Cron starts the tick as the dedicated Unix user inside the runner compose project.
2. Kill on → report, exit.
3. For each opted-in repo: load checklist, overrides, env, state.
4. Nothing due after level multiply → next repo. All idle → exit.
5. Run due checks. API fail → leave that item `last_run` unchanged; continue other items.
6. Admit signals. Dry-run → log would-spawn; live → spawn if under caps and fingerprint unseen.
7. Write state, rotate logs, update health stamp.

## Tokens (minimum)

| Secret | Minimum scope |
| --- | --- |
| `FORGE_TOKEN` | Read contents and metadata for that repo only |
| `TRACKER_TOKEN` | Read tasks changed since a timestamp in that tracker project |
| `LOG_TOKEN` | Read PROD error logs for that app |
| `HEALTH_TOKEN` | Read health or error export when logs need a second credential |
| `AGENT_TOKEN` | Create cloud-agent runs targeted at that repo |
| Advisory / registry | None when the feed is public; else read-only audit via the consumer command |

Runner forge token stays read-only. Spawned agents use the cloud-agent platform credentials to open PRs.

## Isolation

Separate compose project name. Dedicated Unix user, not root, not the reverse-proxy user. No published ports; outbound only. Do not join other compose networks, bind host `80`/`443`, or edit the reverse proxy. Logs: JSON lines under the state dir; host logrotate. Health: last successful tick age under two hours and kill file readable. Update: compose pins a git ref of this pack; fetch that ref; recreate only this project.

Verify before: snapshot listen sockets, compose project list, container list, reverse-proxy config hash. Verify after: same snapshot except the runner project; no new LISTEN; other containers still up; proxy still serves its existing ports.

## Failure modes

| Case | Behavior |
| --- | --- |
| API down | Skip that check; keep `last_run`; log; continue |
| Cap hit | No spawn; queue holds findings; report |
| Duplicate finding | Fingerprint updates the queue line; ledger skips a second agent |
| Kill on | No checks, no spawn |
| Checklist missing or invalid | Skip repo; log; continue |

## Rollout

1. Install isolated project. `FACTORY_MODE=report` for one day. No agents, no PRs.
2. Review the report. Flip one repo to live with low caps.
3. Add repos only after isolation snapshots still match.

## Open questions

- Numeric global and per-repo PR and spend caps
- Confirm `maintenance` / `quiet` multipliers
- Tracker adapter lives in the consumer; which env keys
- Timezone for `daily@HH` (proposal: UTC)
- Whether unattended spawn skips the interactive request yes (proposal: admitted signal is the request; merge gate stays)
- State backup off-host
- Webhook receiver later: still no new public port, or a path on the existing proxy owned by someone else
