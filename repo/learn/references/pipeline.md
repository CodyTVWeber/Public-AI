# Learn retro pipeline

Harvest detects correction, frustration, disagreement, and rework. Adapters turn dumps into envelopes; `opportunity.mjs` wraps hits with `contentFingerprint` ([Fingerprint](../../../docs/glossary.md#fingerprint)); `aggregate.mjs` clusters by fingerprint; `lookback.mjs` scans on a cadence and prints a findings report.

## Architecture

| Piece | Where it runs | Connection |
| --- | --- | --- |
| `harvest.mjs` | Local Node | JSONL in, hits out |
| `opportunity.mjs` | Local Node | Hit plus envelope to opportunity record |
| `aggregate.mjs` | Local Node | Opportunity JSONL to clusters |
| `lookback.mjs` | Local CLI or scheduled job | Adapters, harvest, aggregate, findings report |
| Adapters | Same CLI | Read `--dir` or bundled fixtures |
| `learn` skill | Consuming AI | Live harvest, lookback JSON, or `report` markdown |
| Cursor Automation | Cursor cloud, human-enabled | Automation prompt names [cursor-automation.md](cursor-automation.md) |
| Grok Bot routine | Bot host, human-enabled | Prompt: [grok-bot-routine.md](grok-bot-routine.md) |

State lives under `$PUBLIC_AI_LEARN_STATE` (default XDG state). Transcripts and dumps stay out of the git tree.

## Cadence

| Piece | Cadence | Owner |
| --- | --- | --- |
| Mid-conversation harvest | Each user turn that matches harvest kinds | Consuming AI, always-on rule |
| `lookback.mjs` | `--cadence daily` (window `1d`) or `weekly` (`7d`); `PUBLIC_AI_LEARN_CADENCE` | Human or scheduled job |
| Cursor Automation | Daily `15 6 * * *` (06:15 UTC); weekly `15 6 * * 1` | Automation prompt names [cursor-automation.md](cursor-automation.md) |
| Grok Bot routine | Same clocks | Human pastes [grok-bot-routine.md](grok-bot-routine.md) |
| PR comment scan | With lookback via `cursor-pr` | Same job as lookback |
| Findings | Title `Retro findings (rolling)`; window in body | Cursor Automation: `emit-retro.mjs` onto `.ai/intake/signals.jsonl`. Other hosts: one upsert via `post-retro.mjs` (label `retro`) |

## Data sources

| Source | Adapter | Access | Confirmed | Tests |
| --- | --- | --- | --- | --- |
| Live chat | none (skill runs harvest on the host transcript) | Host transcript or last user text | yes | harvest tests |
| Chat JSONL | `adapters/chat-transcript.mjs` | `--dir` of `*.jsonl` | yes | fixtures |
| Cursor cloud sessions | `adapters/cursor-cloud.mjs` | MCP `list-cloud-agents` and `batch-fetch-details`, dumped to `--dir` | dump path yes; bare cron MCP unconfirmed | fixtures |
| Cursor / GitHub PR comments | `adapters/cursor-pr.mjs` | `gh api` dump or `--dir` of review-comment JSON | yes when `gh` is authenticated | fixtures |
| Grok Bot sessions | `adapters/grok-bot.mjs` | Export path unconfirmed | no | fixtures |

Opportunity shape: [opportunity.md](opportunity.md). Safety: [SKILL.md](../SKILL.md).
