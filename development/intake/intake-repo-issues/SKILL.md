---
name: intake-repo-issues
description: Turn a scheduled code-repo issue window into one aggregate intake digest signal per repo. Use for weekly or daily issue digests, not per-issue triage.
argument-hint: "[--config FILE | --input FILE] [--now ISO]"
---

# Intake repo issues

Sub-intake of [intake](../SKILL.md). Does not route. Pull only. No webhook.

One run, one signal per watched repo. The signal is a window digest: opened/closed counts and trend, top themes with issue numbers, duplicate clusters, stale opens, and overlap with complexity hotspot folders when supplied.

| Config | Meaning |
| --- | --- |
| `repos` | Host, owner, repo, `token_env` (secret stays in the env) |
| `schedule` | `weekly` (default) or `daily` |
| `labels` | Keep only issues with one of these labels; empty keeps all |
| `include_prs` | Default `false` |
| `stale_days` | Open issues quieter than this count as stale (default 21) |
| `hotspots` | Folder paths to intersect with issue area mentions |

`source` is `repo-issues`. `kind` is `bug`. `tier` is `pull`. `payload.source_id` is `host/owner/repo/window`. Fingerprint follows that id and the stable digest title. The script calls `signal.mjs` `append()` onto `.ai/intake/signals.jsonl`, so a re-run in the same window updates the queue line instead of duplicating.

`scripts/intake-repo-issues.mjs [--config FILE] [--input FILE] [--root DIR] [--now ISO] [--hotspots FILE]`. Offline fixtures use `--input`. Live pull reads `.ai/intake/repo-issues.json` (see `config.example.json`). Shared fetch and analysis: [shared/repo-issues](../../../shared/repo-issues/README.md) (also used by the ai-health issue sweep).
