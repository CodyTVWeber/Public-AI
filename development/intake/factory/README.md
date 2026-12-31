# Factory runner

Hourly tick over opted-in repos: run due checks, admit findings on the [intake queue](../references/sub-intake.md), gate each against the prior-work ledger, and spawn at most one live coding agent per fingerprint. Design: [AI-factory hourly runner](../../../docs/2026-12-31-ai-factory-hourly-runner.md).

- Runs as a separate compose project, `ai-factory-runner`: non-root user, no published ports, outbound only
- `FACTORY_MODE=report` (default) records verdicts, spawns nothing, opens nothing, charges no cap. Only the exact value `live` spawns
- A file named `kill` in the state directory, or `FACTORY_KILL=1`, ends the tick before any check
- No risk classifier: every spawned change is not-low, so the agent opens a PR and waits

## One report-only tick

Without a container, from the pack root:

```sh
FACTORY_MODE=report FACTORY_CONFIG=/srv/factory/config/repos.json FACTORY_STATE_DIR=/srv/factory/state \
  node development/intake/factory/factory_tick.mjs
```

In the container, with [the compose variables](#compose-variables) in `/srv/factory/factory.env`:

```sh
FACTORY_MODE=report docker compose --env-file /srv/factory/factory.env \
  -f development/intake/factory/compose.yml run --rm --build tick
```

Each verdict is one JSON line on stdout, in `logs/tick.jsonl`, and in `reports/latest.json` under the state directory. `held` names what stops a spawn: `repo-prs`, `repo-runs`, `total-prs`, `total-runs`, `killed`, `no-spawn-adapter`, or `spawn-failed`.

## Install

1. Create a dedicated Unix user for the runner. It owns the config, state, and checkout directories
2. Clone this pack at a chosen git ref
3. Clone each opted-in repo into the checkout directory. The runner writes `.ai/intake/` there, so the repo ignores its queue files
4. Write `repos.json` and one secrets file per repo (mode `0600`, owned by the runner user) in the config directory
5. Record listen sockets, compose projects, containers, and the reverse-proxy config hash
6. Run one report-only tick
7. Compare the record: the only addition is this project, with no new listening socket
8. Add the cron line and log rotation
9. Review a day of reports, then set `FACTORY_MODE=live`

### Compose variables

| Variable | Value |
| --- | --- |
| `FACTORY_UID`, `FACTORY_GID` | Ids of the runner user |
| `FACTORY_CONFIG_DIR` | Host directory mounted read-only at `/config` |
| `FACTORY_STATE_DIR` | Host directory mounted at `/state` |
| `FACTORY_REPOS_DIR` | Host directory mounted at `/repos` |
| `FACTORY_MODE` | `report` (default) or `live` |
| `FACTORY_PACK_CONTEXT` | Optional build context: this pack's git URL with `#<ref>`. Default: the local checkout |

### Host config

`/config/repos.json`. Paths are paths inside the container.

```json
{
  "repos": [
    {
      "id": "example-app",
      "root": "/repos/example-app",
      "env_file": "/config/example-app.env",
      "sync": ["git", "pull", "--ff-only"]
    }
  ]
}
```

`sync` is optional and runs before the checklist is read.

### Cron and log rotation

```text
0 * * * * cd /srv/factory/pack && docker compose --env-file /srv/factory/factory.env -f development/intake/factory/compose.yml run --rm tick >> /srv/factory/state/logs/cron.log 2>&1
```

```text
/srv/factory/state/logs/*.log /srv/factory/state/logs/*.jsonl {
  weekly
  rotate 8
  compress
  missingok
  notifempty
  copytruncate
}
```

Cron does not build. To update, move the pack ref, then run `docker compose ... build tick` for this project only.

## Secrets

All opted-in repos share one container and user, so an adapter can read every mounted secrets file and ledger. Opt in only repos that are trusted equally. Whoever starts compose needs daemon access, which is root-equivalent on the host.

Each repo's secrets file holds `NAME=value` lines. An adapter gets every non-token value and only the tokens in its row. Name every secret `*_TOKEN`.

| Token | Minimum scope | Given to | Report mode needs it |
| --- | --- | --- | --- |
| `FORGE_TOKEN` | Read contents, metadata, pull requests, CI, default-branch commits of that repo | `sync`, `status`, `vuln`, `feeds` | When the repo is private or an adapter reads the forge |
| `TRACKER_TOKEN` | Read tasks changed since a time; create a task only when `escalate` uses it | `tracker`, `escalate` | With a `tracker` item (read only) |
| `LOG_TOKEN` | Read production error logs of that app | `logs` | With a `logs` item |
| `HEALTH_TOKEN` | Read the health or error export, when logs need a second credential | `logs` | Only then |
| `AGENT_TOKEN` | Create runs, read run status, follow up | `status`, `spawn`, `followup` | No |

## Target repo keys

| File | Need | Keys |
| --- | --- | --- |
| `.ai/factory/checklist.json` | Required; absent → repo skipped, invalid → repo skipped with an error | `items[]` of `id`, `check`, `tag` |
| `.ai/factory/overrides.json` | Needed for adapters | `level`, `caps`, `adapters`, `ledger_retain_days`, `stale_hours`. Consumer ids live here; the pack ships no consumer ids |
| `.ai/intake/config.json` | With a `feeds` item | `sources[]` ([pull adapters](../references/pull-adapters.md)) |
| `.ai/stack-paths.json` | Optional | Areas for relatedness ([stack-paths](../../../shared/stack-paths.md)) |

```json
{
  "items": [
    { "id": "tasks", "check": "tracker", "tag": "hourly" },
    { "id": "advisories", "check": "vuln", "tag": "daily@4" }
  ]
}
```

| Key | Values | Default |
| --- | --- | --- |
| `check` | `tracker`, `vuln`, `logs`, `feeds`. Reserved idea (not accepted): `synthetic` for a scheduled E2E device probe ([device-emulator](../../build/verify-change/references/device-emulator.md)) | |
| `tag` | `hourly`, `daily@HH`, `weekly@<mon..sun>`, `monthly@<1..31>`, in America/Chicago. `daily@4` and `daily@04` are 4 AM | |
| `level` | `active`; `maintenance` (`hourly` runs as `daily@04`); `quiet` (weekly and monthly only) | `active` |
| `caps` | `{ "prs": n, "runs": n }` per day for this repo | `3`, `6`. All repos together: `5`, `10` |
| `stale_hours` | Number, or one number per level | `4` |
| `ledger_retain_days` | Days of resolved detail | `30` |
| `adapters.<name>` | Pack object `{ "pack", "provider", ... }` or a legacy argument array, run from the repo root | |

A tag that has never run is due at once. A tick with no due item for a repo only prunes its ledger.

## Adapter contracts

Pack adapters live in [adapters/](adapters/). The consumer names a pack adapter or a legacy command. They run inside the runner image (Node, `sh`, `git`). Exit 0 means success; a failed check keeps its last run. Each call ends after five minutes. Production reads are GET. Tokens stay in the repo secrets file.

| Adapter | Stdin | Stdout |
| --- | --- | --- |
| `tracker` | | One [signal row](../references/sub-intake.md) per line: tasks changed since the last run |
| `vuln` | | One [advisory row](../references/pull-adapters.md#advisory-row) per line |
| `logs` | | One [log line](../references/pull-adapters.md#logs) per line |
| `status` | Ledger row | `{ "run": { "status": "running\|finished\|errored\|missing", "last_activity_at" }, "pr": { "number", "state": "open\|merged\|closed", "updated_at" }, "branch", "commit_at", "ci_at", "merged_at", "deployed_at" }` |
| `spawn` | `{ repo, fingerprint, attempt, branch, pr, prompt }` | `{ "agent_id", "branch" }` |
| `followup` | Ledger row | `{}` |
| `escalate` | `{ at, repo, fingerprint, title, pr, branch, attempts }` | `{}` |

A pack adapter is `{ "pack": "<name>", "provider": "<provider>", ...keys }`. The runner starts `adapters/<pack>.mjs` and passes the object as `FACTORY_ADAPTER`. A legacy value is still an argument array.

| Adapter | Provider | Keys |
| --- | --- | --- |
| `tracker` | `workspace` | `api_base`, `workspace`, `projects[]` |
| `vuln` | `github` | `api_base`, `owner`, `repo` |
| `logs` | `project` | `api_base`, `rest_base`, `project`, optional `hours` |
| `status` | `cloud` | `api_base`, plus `forge`: `api_base`, `owner`, `repo` |
| `spawn` | `cloud` | `api_base`, `repository`, `model`, optional `ref` (default `main`), optional `fast` |
| `followup` | `cloud` | `api_base` |
| `escalate` | `file` | optional `path` (default `.ai/factory/escalations.jsonl`) |

```json
{
  "level": "active",
  "adapters": {
    "tracker": {
      "pack": "tracker",
      "provider": "workspace",
      "api_base": "https://tracker.example/api",
      "workspace": "ws-example",
      "projects": ["proj-example"]
    },
    "vuln": {
      "pack": "vuln",
      "provider": "github",
      "api_base": "https://forge.example",
      "owner": "example-owner",
      "repo": "example-repo"
    },
    "logs": {
      "pack": "logs",
      "provider": "project",
      "api_base": "https://logs.example/v1",
      "rest_base": "https://project.example/rest/v1",
      "project": "proj-example"
    },
    "status": {
      "pack": "status",
      "provider": "cloud",
      "api_base": "https://agent.example",
      "forge": {
        "api_base": "https://forge.example",
        "owner": "example-owner",
        "repo": "example-repo"
      }
    },
    "spawn": {
      "pack": "spawn",
      "provider": "cloud",
      "api_base": "https://agent.example",
      "repository": "https://forge.example/example-owner/example-repo",
      "model": "example-model",
      "fast": false
    },
    "followup": { "pack": "followup", "provider": "cloud", "api_base": "https://agent.example" },
    "escalate": { "pack": "escalate", "provider": "file" }
  }
}
```

- `FACTORY_SINCE` holds the item's last successful run, empty on the first. `tracker` returns the tasks changed since then
- Without `status`, a launched row stays `skip-active`: the runner never risks a second agent
- A `feeds` finding counts when its queue row is added or changes. A source run through `intake-pull` skips rows its cursor has seen, so use `via: "check-signal"` or a `logs` or `vuln` item where recurrence matters

## Gate

| Verdict | When | Live tick |
| --- | --- | --- |
| `launch` | Queued, no agent | Spawn under caps |
| `skip-active` | Progress inside `stale_hours`, or liveness unknown, or nothing to act on | Follow up when the finding returns |
| `wait-deploy` | PR merged, no deploy observed | Wait |
| `relaunch-dead` | Run finished with no PR, errored, or missing | Spawn with the prior branch and PR |
| `relaunch-stale` | Silent past `stale_hours`: a running agent, or an idle open PR whose finding returns | Spawn with the partial work |
| `relaunch-once` | Finding seen after `deployed_at` | One more run |
| `escalate` | Finding seen after the second deploy, or PR closed without merge | Append to `reports/escalations.jsonl`, run `escalate`, stop until cleared |

The agent prompt is [factory_step-zero.md](factory_step-zero.md).

## Risk ratchet

Append-only consumer files under `.ai/risk/restrictions/` may raise `min_risk` for matched surfaces. A device-integration path may take such a restriction. Schema may only raise risk; never lower. Design: [one-way risk ratchet](../../../docs/2026-12-31-ai-factory-hourly-runner.md#one-way-risk-ratchet). Pattern: [device-emulator](../../build/verify-change/references/device-emulator.md).

## Operate

| Job | Command after `run --rm tick` |
| --- | --- |
| Health: last tick under two hours old (exit 1 when not) | `--health` |
| Let an escalated row launch again | `--clear <repo-id> <fingerprint>` |

`tick.lock` in the state directory stops overlapping ticks; a lock older than two hours is replaced.
