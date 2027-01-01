---
name: deploy
description: After a PR/MR is merged, observe merge → default-branch pipeline → release/deploy to PROD until the change is live; hand deployed-to-PROD proof to monitor. Strictly read-only; on failure reports with log tail and asks. Use for "watch the deploy", "is it in prod yet", /deploy, or when a chain names deploy.
argument-hint: "<number> [env=prod] [max-time=2h]"
---

# Deploy

Runs alone on a merged PR. A chain may place it in any order. Input is a merged PR; proof of PROD goes to [`monitor`](../monitor/monitor.md) when that skill runs. Self-paced, read-only. Host CLI: `gh` or `glab`. Rollback and ops leaves in the request `## Testing Strategy` are extra proof to report when present. Deploy stays read-only. Medium and high: backup evidence from [recoverable-change](../../../shared/recoverable-change.md) is already on the PR before merge. Prefer fix-forward over revert. Ship depth: [tier-depth](../../../shared/tier-depth.md).

## Each tick (read-only)

- `development/ship/watch/scripts/mr-state.sh <n>` → `state` must be `merged`. `open` → stop: not watch's end yet. `closed` → stop: nothing to deploy
- Merge commit: `gh pr view <n> --json mergeCommit` · `glab api projects/:id/merge_requests/<n>` (`merge_commit_sha`)
- Default-branch pipeline for that commit: `gh run list --commit <sha>` · `glab api "projects/:id/pipelines?sha=<sha>"`
- Release/deploy record: deploy jobs in that pipeline, or a release pipeline and environment deployment: `gh api repos/:owner/:repo/deployments -f sha=<sha>` · `glab api "projects/:id/deployments?environment=<env>"`
- Exit 3 from a script = CLI missing or unauthenticated: stop, tell user

## States

| Seen | Do |
|---|---|
| Pipeline running or pending | Wait |
| Manual gate or approval pending | Report once: job name, who can approve. Never approve or play it |
| Deploy job running | Wait |
| Deploy succeeded, proof found (below) | Stop, hand off |
| Pipeline or deploy job failed | Stop, report failure (below) |
| No pipeline or deploy record for the commit after ~15 min | Report what was searched, ask |

## Proof of deployed to PROD

One of, tied to the merge commit:

- Deploy link or environment record `success` for `env=`
- Version or commit visible in the health endpoint (check with the repo's approved tool or a script's own HTTP client; never `curl`/`wget`)

Hand off `{commit, env, proof link or version, deployed_at}` to `monitor`; window starts at `deployed_at`. Proof missing → ask once. Never report an undeployed change as deployed.

Last MR of a stack: the lead moves each request on this proof ([write-plan](../../plan/write-plan/write-plan.md#pull-first-kanban) step 4); deploy never writes it.

## Slow rollout

Build, pull, health-check, or migration time: [speed-up deployments](../../../engineering/speed-up/references/deployments.md). Read-only here: report, never change.

## Failure

Failed job name, URL, last ~80 log lines (`gh run view <id> --log-failed` · `glab api projects/:id/jobs/<id>/trace`, tail). Ask the human what to do. Never retry, re-run, rollback, revert, flag flip, or fix forward.

## Cadence

| Item | Rule |
|---|---|
| Running pipeline or deploy | Wake ~5 min later |
| Waiting on a human gate | ≥20 min |
| End time | `max-time=` (default `2h`); no unbounded loop: [loop-limits](../../../shared/loop-limits.md) |
| Quiet ticks | Say nothing. Report only state changes, ≤3 lines |

## Stop when

Proof found, failure reported, user says stop, `max-time` reached (report state and what is pending, never reschedule), or no deploy exists to observe. A wakeup that fires after stop: one read-only check, end, do not reschedule.

## Post-merge Actions path

The reusable [`post-merge-monitor`](../post-merge-monitor/SKILL.md) workflow runs a consumer-supplied `deploy_check_command` that exits 0 when the merge SHA is live and prints JSON whose `url` is the **site root** (same meaning as `production_app_url`), not a deep probe path. That is the standing factory deploy stage; this skill remains the agent read-only observer. Prefer the workflow proof when both run.

## Never

- Write anything: no merge, approve, play gate, retry, rollback, redeploy, ticket, or message
- Cloud CLIs: verify the identity is read-only before each command; any other role → stop, report it

## Report

PR/MR URL · merge commit · pipeline state · deploy state · proof (link or version) · handoff to `monitor` or failure with log tail.
