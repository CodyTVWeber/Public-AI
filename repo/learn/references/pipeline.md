# Learn retro pipeline

Harvest detects correction, frustration, disagreement, and rework on exported or live transcripts. Adapters turn dumps into envelopes; `opportunity.mjs` wraps harvest hits; `aggregate.mjs` clusters by fingerprint; `lookback.mjs` wires adapters for scheduled scans.

## Architecture

| Piece | Where it runs | Connection |
| --- | --- | --- |
| `harvest.mjs` | Local Node | JSONL in, hits out |
| `opportunity.mjs` | Local Node | Hit plus envelope to opportunity record |
| `aggregate.mjs` | Local Node | Opportunity JSONL to clusters and proposals |
| `lookback.mjs` | Local CLI | Adapters, harvest, opportunity, aggregate |
| Adapters | Same CLI | Read `--dir` or bundled fixtures |
| `learn` skill | Consuming AI | Reads opportunity JSONL or lookback stdout |
| Cursor Automation | Cursor cloud, human-enabled | Cron prompt: export sessions, run lookback, load `learn` on proposals |
| Grok Bot routine | Bot host, human-enabled | Same prompt against the grok-bot adapter |

State lives under `$PUBLIC_AI_LEARN_STATE` (default XDG state). Transcripts and dumps stay out of the git tree.

## Cadence

| Piece | Cadence | Owner |
| --- | --- | --- |
| Mid-conversation harvest | Each user turn that matches harvest kinds | Consuming AI, always-on rule |
| `lookback.mjs` | On demand | Human or scheduled job |
| Cursor Automation | Daily `15 6 * * *` (06:15 UTC) | Human enables; prompt below |
| Grok Bot routine | Daily at the same clock once access is confirmed | Stub until export format is confirmed |
| PR comment scan | With lookback via `cursor-pr` | Same job as lookback |
| Proposal PR | Cluster `count >= --min` (default 3) | `learn` skill after lookback |

### Cursor Automation prompt

Export recent cloud session dumps into a directory. Run `node repo/learn/scripts/lookback.mjs --dir <export-dir> --source cursor-cloud --source cursor-pr --min 3`. For each cluster with a non-null `proposal`, load `repo/learn/SKILL.md` and open a public AI files PR.

## Data sources

| Source | Adapter | Access | Confirmed | Tests |
| --- | --- | --- | --- | --- |
| Live chat | none (skill runs harvest on the host transcript) | Host transcript or last user text | yes | harvest tests |
| Chat JSONL | `adapters/chat-transcript.mjs` | `--dir` of `*.jsonl` | yes | fixtures |
| Cursor cloud sessions | `adapters/cursor-cloud.mjs` | MCP `list-cloud-agents` and `batch-fetch-details`, dumped to `--dir` | dump path yes; bare cron MCP unconfirmed | fixtures |
| Cursor / GitHub PR comments | `adapters/cursor-pr.mjs` | `gh api` dump or `--dir` of review-comment JSON | yes when `gh` is authenticated | fixtures |
| Grok Bot sessions | `adapters/grok-bot.mjs` | Export path unconfirmed | no | fixtures |

Opportunity shape: [opportunity.md](opportunity.md).