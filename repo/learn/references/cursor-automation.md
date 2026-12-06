# Cursor Automation: learn lookback

Paste into a Cursor Automation. Cadence: daily `15 6 * * *` (06:15 UTC). Weekly: `15 6 * * 1` plus `--cadence weekly`.

## Prompt

1. Export Cursor cloud agent transcripts (MCP `list-cloud-agents`, `batch-fetch-details`) and PR review comments (`gh api`) into a dump directory. Never commit dumps. Grok Bot dumps stay off unless an export format exists (`adapters/grok-bot.mjs` is unconfirmed).
2. From a Public-AI checkout run:

```sh
node repo/learn/scripts/lookback.mjs --dir "$DUMP" --cadence daily --format md --min 3
```

JSON (same flags, `--format json`) has `report.title`, `report.ship`, `report.findings`.
3. Load `repo/learn/SKILL.md`. Each finding lists both destinations: local install, and a Public-AI issue or PR.
4. Title: `report.title` (`Retro findings: <start> to <end>`). Body: markdown stdout.
5. `report.ship` is `safe-pr` only when every finding is `safe`: open a PR and merge when checks are green. Otherwise (`issue-or-draft`, the default): open a GitHub issue or a draft PR. Do not auto-merge.
6. Safety rule lives in the skill. Unsure → complex.
