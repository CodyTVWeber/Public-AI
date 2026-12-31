# Retro automation

Current. Role: lookback over agent transcripts and PR review comments; file findings so consuming AIs need fewer corrections. Shared: [automations](../../../shared/automations.md) (workers, Ladder, PR, merge classes, never, privacy, naming, model policy).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing. The skill and reference named below win over both.

## Sources

Read and follow `repo/learn/SKILL.md` and `repo/learn/references/pipeline.md` as they are on `origin/main`; they win over this file.

## Run

1. Export cloud agent transcripts and PR review comments into a dump directory outside the repo. Never commit dumps. Only the config's `sources` are read. A source that cannot be reached → skip it; say so in the report.
2. Run `node repo/learn/scripts/lookback.mjs --dir "$DUMP" --cadence <cadence> --format json --min <min_occurrences>` with the config's values (defaults `weekly`, `3`).
3. Pipe that JSON into `node repo/learn/scripts/post-retro.mjs`. It upserts one open issue titled `Retro findings (rolling)` (label `retro`): replaces the body with the latest window, keeps `## Tracked fingerprints`, and comments the run delta. Never open a second retro issue. Never refile a tracked fingerprint.
4. `report.ship` is `safe-pr` only when every finding is `safe` and `mode` is `fix` → open a PR; merge when green and `auto_merge` is true. `mode: report` → the rolling issue only. Otherwise keep the rolling issue, or a draft PR when an issue cannot be opened. Unsure means complex. Never merge a complex finding.
5. No findings: no PR; still upsert the rolling issue only when the lookback JSON has a report (empty findings allowed).
6. A previous retro PR is open → finish it first (merge if safe and green, else leave it).

## Privacy

Strict. No secrets, tokens, emails, home paths, employer names, or ticket ids in any excerpt, issue, PR, or memory.

## Memory

Last window scanned, rolling issue URL, tracked fingerprints already on that issue.

## Config

Job key `retro`, read through [Config](../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `cadence`, `sources`, `min_occurrences`.

## Sources of input

Export needs: MCP `list-cloud-agents` and `batch-fetch-details` for transcripts, `gh api` for review comments. A missing source → skip it; report. Grok Bot dumps stay off until an export format exists (`adapters/grok-bot.mjs` is unconfirmed).
