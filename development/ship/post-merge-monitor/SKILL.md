---
name: post-merge-monitor
description: Wire or run the reusable post-merge deploy wait, smoke, and optional PROD health Actions workflow after a merge to the default branch. Use when adding post-merge monitor to a consumer, when a chain reaches deploy/monitor on an app with Netlify/Supabase, or when asked about monitor-revert.
argument-hint: "[consumer=] [pack_ref=main]"
---

# Post-merge monitor

Standing GitHub Actions path for the factory stages **deploy → monitor** after merge. Complements the read-only agent skills [`deploy`](../deploy/deploy.md) and [`monitor`](../monitor/monitor.md): those skills observe; this workflow polls the host API when production never posts GitHub commit statuses.

## Factory chain

intake → align → implement → review → merge → **deploy** → **monitor**

## Ship shape

| Piece | Path |
| --- | --- |
| Scripts | `development/ship/post-merge-monitor/scripts/` |
| Reusable workflow | `.github/workflows/post-merge-monitor.yml` (`workflow_call`) |
| Caller template | `repo/setup-repo/assets/ci/github-post-merge-monitor.yml` |

## Consumer receive path

1. Copy the caller template into the consumer `.github/workflows/`.
2. Fill `production_app_url`, `netlify_site_name`, `supabase_project_ref`, `smoke_routes`, `html_shell_markers`, `monitor_ping_login`.
3. Pin `uses: CodyTVWeber/Public-AI/.github/workflows/post-merge-monitor.yml@<ref>` (`main`, a tag, or a SHA). That pin is the scripts/workflow revision.
4. Set secrets `NETLIFY_AUTH_TOKEN`, optional `NETLIFY_SITE_ID`, optional `SUPABASE_ACCESS_TOKEN`.
5. Skills/docs that describe this path arrive on the next `public-ai-sync` library bump (`npm i public-ai-sync@latest` / daily bump automation).

## Stages

1. **Deploy** — Netlify API poll until `context=production` and `commit_ref=<sha>` is `ready`. Skip when token missing or `skip_deploy`.
2. **Smoke** — GET configured routes; require HTTP 200, HTML shell markers, no error-page markers. Skip when `skip_smoke` or no URL/routes.
3. **PROD health** — Supabase Management analytics logs GET-only; baseline before merge vs sample after deploy. Fail on new signatures or rate over multiplier with min count. Skip when token/ref missing or `skip_health`.
4. **Report** — `$GITHUB_STEP_SUMMARY` table; comment the merged PR.
5. **Revert** — on failure, open a PR labeled `monitor-revert` and ping `monitor_ping_login`. Never auto-merge. Consumers exclude that label in their merge classifier via `isMonitorRevertBlocked`.

## Rules

- GET-only against PROD data planes. No SQL writes, function deploys, or migrations from this workflow.
- Pack defaults hold no consumer site names, URLs, project refs, or owner handles.
