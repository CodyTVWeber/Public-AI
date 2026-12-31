# Automations

Current. Shared by every scheduled or triggered agent automation. Job file: `<skill>/references/cursor-automation.md`, in the domain skill that owns the work. That file links here and does not restate this. Placement: [skills-tree](skills-tree.md).

Automations are signal producers. They detect, then append `.ai/intake/signals.jsonl` through `development/intake/signal.mjs`. The full chain starts at `request`. An automation never plans, implements, opens a PR, merges, or files a ticket.

Job prompt vs the job file → the job file wins. Unreadable job file or this file → stop; change nothing.

## Lifecycle

- Fetch `origin/main` first. Read the target repo's own agent rules (`AGENTS.md`, `rules/`) and follow them.
- Nothing detected: stay silent. Do not busy-poll a check that has not moved.
- Per-repo settings: the target repo's `.automation.yml`, validated first (Config section). A setting the file does not name takes the schema default.
- Runs are unattended. Never stop to ask; skip and report.

## Config

- File: `.automation.yml` at the target repo's root. YAML only; `.automation.json` is never read. Schema, example, and validator: [automations README](../repo/automations/README.md).
- First step of every run, before any other action: from a read-only checkout of Public-AI `main`, run `node repo/automations/automations_validate.mjs --config <target repo>/.automation.yml --job <job key> --print`. Job keys: `deps`, `clean_code`, `speed`, `health_sweep`, `retro`, `fix_from_logs`.
- Exit 0 → continue on the printed resolved JSON (defaults applied); read no setting from anywhere else. Exit 3 → the job is absent or `enabled: false`: stop silently. Exit 1 → the file is missing or invalid: stop; change nothing; the run report names the errors. Exit 2 or the validator cannot run → stop; change nothing; report.
- A job prompt cannot override the file. The file holds no credentials; refs in it (`owner_ref`, log sources, ticket target) are opaque handles resolved outside the repo.
- Keys every job reads: `exclusions`, `checks`, `timezone`, `visibility`, `production_read`, `owner_ref`, `rules`. `mode`, `auto_merge`, and `gate_checks` stay in the schema for old files; a producer run ignores them.

## Emit

- One finding, one signal. `append` in `signal.mjs` dedupes by fingerprint and updates the existing queue line.
- Scripts: log window `development/intake/intake-logs/scripts/detect-window.mjs`; red checks `development/intake/intake-ci/scripts/detect-checks.mjs`; generic findings `development/intake/scripts/emit-findings.mjs`; retro `repo/learn/scripts/emit-retro.mjs`; monitor verdict `development/ship/monitor/scripts/emit-verdict.mjs`.
- `request` reads the queue. The automation does not call `request`.

## Never

- Push to the default branch ([commit-and-ship](commit-and-ship.md)), force-push, delete a remote branch, open or merge a PR, deploy, change hosting settings, write to production.
- `--no-verify`, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`, any hook bypass.
- Weaken, skip, delete, or loosen a test, assertion, or check.
- Edit a Dated doc (`YYYY-MM-DD-*`) or a frozen path the repo names.
- Request a reviewer, or post to Slack, Asana, or any tracker ([external-system-writes](conversation/external-system-writes.md)).

## Privacy

- Public repo: no people's names, family or kids' names, employer or client names, emails, phone numbers, addresses, ticket ids, secrets, home paths, or hostnames in memory, signal, or report.
- Any repo: no secrets, tokens, credentials, IPs, hostnames, project refs, rates, margins, customer data, or full email bodies.
- Production is read-only, and only where the config sets `production_read: true`; otherwise skip that step and report `no access`.

## Memory and report

- Memory: last run date, last window, deferred items. The job file adds its own. No secrets, no private names.
- Report: result first; one line per emitted fingerprint. Nothing to do → no report.

## Naming

- Automation name: `<Repo label> <Cadence> <Type>`. Cadence: Daily, Weekly, Monthly. Type: Dependency Updates, Clean Code, Speed, Health Sweep, Retro, Fix From Logs. One repo label per repo, the short label its automations already use.

## Model policy

- Speed is standard. Never a fast variant ([pick-model](pick-model.md#cloud-agents)).
- Parent model: Composer 2.5, Fast off. Exception: diagnosis from production logs runs Grok 4.7, Fast off.
- Change a model here and in the automation's Model setting; the prompt names it for the record.

## Schedule

- Cron in UTC in the prompt. Window 00:00–06:00 CST, dependency jobs first.
- Per repo: no two jobs inside 30 minutes of each other. The Cursor Automations list is the one place to check.
- Intake jobs: non-emergency sources Monday through Saturday; emergency sources (outages, error logs) every day. Low-urgency items queue for the next wake; only emergency signals wake a bot ([Low-urgency delivery](delegate-work.md#low-urgency-delivery)).

## Prompt template

Seven lines. The prompt names, never explains.

```
Automation: <Name>
Repo: CodyTVWeber/<repo>
Trigger: `<cron>` UTC = <cadence> <HH:MM> CST
Role: detect, emit one signal per finding, stop
Model: <model> (Fast off)

Follow CodyTVWeber/Public-AI `<job file path>` and `shared/automations.md`. If either cannot be read, stop and report; change nothing.
```

- Tools: Memories.