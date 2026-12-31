---
name: post-merge-monitor
description: Wire or run the reusable post-merge deploy, smoke, and optional health Actions workflow after a merge to the default branch. Use when adding post-merge monitor to a consumer, or when a chain reaches deploy/monitor.
argument-hint: "[consumer=] [pack_ref=main]"
---

# Post-merge monitor

Standing GitHub Actions path for the factory stages **deploy → monitor** after merge. Complements the read-only agent skills [`deploy`](../deploy/deploy.md) and [`monitor`](../monitor/monitor.md). Provider-specific deploy and health checks stay in the consumer; this pack owns the stage chain and thresholds. Device-integration consumers: synthetic probe rules in [`device-emulator`](../../build/verify-change/references/device-emulator.md).

## Factory chain

Boundary: [Flow](../../chains/README.md#flow). This skill covers **deploy** → **monitor** after merge.

## Ship shape

| Piece | Path |
| --- | --- |
| Scripts | `development/ship/post-merge-monitor/scripts/` |
| Reusable workflow | `.github/workflows/post-merge-monitor.yml` (`workflow_call`) |
| Caller template | `repo/setup-repo/assets/ci/github-post-merge-monitor.yml` |
| Neutral deploy adapter example | `scripts/adapters/httpContains.mjs` |

## Consumer receive path

1. Copy the caller template into the consumer `.github/workflows/`.
2. Set `production_app_url`, `smoke_routes`, `html_shell_markers`, `monitor_ping_login`.
3. Point `deploy_check_command` and `health_sample_command` at consumer adapter scripts (optional; omit or skip to skip that stage).
4. Map consumer credentials into generic secrets `DEPLOY_TOKEN` and `HEALTH_TOKEN` (or use `secrets: inherit` and have adapters read whatever env the consumer exports).
5. Pin `uses: CodyTVWeber/Public-AI/.github/workflows/post-merge-monitor.yml@<ref>`.
6. Skills/docs arrive on the next `public-ai-sync` library bump.

## Caller permissions

The reusable workflow declares `contents: write` and `pull-requests: write` so failure can push a revert branch and open a PR. Callers must grant the same (or broader) permissions on the job that `uses:` this workflow; Actions will not escalate. The caller template sets both. `actions: read` is enough for concurrency metadata.

## Stages

1. **Deploy** — run `DEPLOY_CHECK_COMMAND` / `deploy_check_command`. Exit 0 when the merge SHA is live. Stdout: JSON `{"ok":true,"url":"https://...","detail":"..."}` or a final line that is the production URL. **`url` is the site root** (same meaning as `production_app_url`), not a probe path. Smoke joins each `smoke_routes` path onto that root. Skip when the command is empty or `skip_deploy`.
2. **Smoke** — GET configured routes on the deploy URL (or `production_app_url`); require HTTP 200, HTML shell markers, no error-page markers. Joining skips a duplicate when the base already ends with the route path.
3. **Health** — run `HEALTH_SAMPLE_COMMAND` twice with `WINDOW_START_MS` / `WINDOW_END_MS` (and ISO twins) for baseline (before merge) and sample (after deploy + delay). Stdout JSON: `{"errorCount":N,"windowMs":N,"signatures":[{"signature":"…","count":N}]}`. Fail on new signatures or rate over multiplier with min count. Skip when the command is empty or `skip_health`.
4. **Report** — `$GITHUB_STEP_SUMMARY` table; comment the merged PR.
5. **Signal** — on failure, append one monitor signal to `.ai/intake/signals.jsonl` through `development/intake/signal.mjs` and ping `monitor_ping_login` on the merged PR comment. Full chain starts at `request`.
6. **Revert** — on failure, open a PR labeled `monitor-revert` (bot git author `github-actions[bot]`) and ping `monitor_ping_login`. Never auto-merge. Consumers exclude that label via `isMonitorRevertBlocked`.

## Rules

- Pack holds no vendor host APIs, product URLs, or vendor secret names.
- Health and deploy adapters that touch production data planes stay GET-only / read-only in the consumer.
