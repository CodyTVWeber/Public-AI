# Grok Bot routine: learn lookback

Paste into a Grok Bot scheduled routine. Cadence clocks: [pipeline.md](pipeline.md#cadence) (weekly runs add `--cadence weekly`).

## Prompt

1. Session export for this bot is unconfirmed. When an export exists, write it as JSON dumps (`id`, `createdAt`, `messages` JSONL string) under a dump directory. Never commit dumps. Without an export, skip `--source grok-bot` or run `--fixtures` only in tests.
2. Also accept Cursor cloud and chat JSONL dumps in the same `--dir` layout the adapters already read.
3. From a Public-AI checkout run:

```sh
node repo/learn/scripts/lookback.mjs --dir "$DUMP" --cadence daily --format md --min 3
```

4. Load `repo/learn/SKILL.md`. Each finding lists both destinations: local install, and a Public-AI issue or PR.
5. Title: `report.title`. Body: markdown stdout.
6. `safe-pr` (every finding `safe`): PR, merge when checks are green. `issue-or-draft` (default): GitHub issue or draft PR. Do not auto-merge. Unsure → complex.
