---
name: monitor-ui
description: Post-deploy UI signals from logs and a live look at the PROD screens, via the shared success predicate. Use when monitor dispatches a UI change in the post-deploy window.
---

# Monitor UI

Timing: the post-deploy window after `watch` ends. Read-only.

## Command

```bash
development/shared/success/scripts/define.sh --type ui --where deployed
```

## Route

Route is logging. Look for a log line that the named job on the screen finished. The parent [`monitor`](../monitor/monitor.md) playbook writes the monitoring log entry.

## Live look

Visit the PROD screens and compare them with what verify proved. Procedure: [live-look](references/live-look.md).

1. URLs from the plan's Monitoring plan or the deploy proof. None → find the deployed URLs (PROD included): README and repo docs first (deploy, environments, links), then RUM or analytics view URLs, routes and links in the diff, pages that embed the widget. No confident match or several candidates → ask the user for the deployed URLs; never guess a URL or probe sibling paths. Public pages, or a read-only session someone provided (`--storage-state`). Never log in, bypass auth, or submit a form
2. `development/shared/ui/scripts/ui-capture.mjs <url>... --out <dir>` at the verify viewports and schemes. Exit 4 → signal `manual`, install hint in the log
3. `ui-diff.mjs <verify png> <prod png>`: `exact` frames use the threshold verdict; `partial` and `reference` get AI judgment on the pair
4. Console errors, failed requests, and broken assets come from `report.json`
5. Signals into the tick's CURRENT JSON; `compare.sh` decides the verdict. A regression becomes an intake signal through `monitor`'s final report

Never change anything: no deploy, flag, cache purge, or form submit. No field entry or Next/Submit clicks in PROD (real records or leads): load pages and assert on what renders.

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.
