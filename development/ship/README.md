# Ship

Watch the pull request, the deploy, then the deployed result. That result is the next input. Every loop has an end time: [loop-limits](../../shared/loop-limits.md).

| Skill | Does |
|---|---|
| [deploy](deploy/SKILL.md) | Watch a merged change reach PROD, read-only |
| [monitor](monitor/SKILL.md) | Watch a deployed change for a set window |
| [post-merge-monitor](post-merge-monitor/SKILL.md) | Reusable Actions deploy wait, smoke, optional PROD health after merge |
| [monitor-database](monitor-database/SKILL.md) | Post-deploy database signals as read-only checks, via the shared success predicate |
| [monitor-ui](monitor-ui/SKILL.md) | Post-deploy UI signals from logs and a live look at PROD screens, via the shared success predicate |
| [update-dependencies](update-dependencies/SKILL.md) | Bump outdated packages on a cadence; one `deps/` PR |
| [watch](watch/SKILL.md) | Watch a PR before merge until the pipeline is green (scheduled babysit: [Scheduled mode](watch/watch.md#scheduled-mode)) |
| [watch-mr-pipeline](watch-mr-pipeline/SKILL.md) | Alias for watch in scheduled mode |
