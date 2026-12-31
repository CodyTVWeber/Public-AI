---
name: learn
description: Turn correction, frustration, disagreement, rework, and significant human decisions or changes in a pipeline run into durable public AI artifacts. Use after a significant event in any station, or with opportunity JSONL, live harvest, or lookback findings.
argument-hint: "[opportunity JSONL | transcript path | lookback JSON]"
---

# Learn

Input: opportunity JSONL, lookback JSON (`report`), or a live transcript. No file → `scripts/harvest.mjs` on the host transcript; wrap with `scripts/lib/opportunity.mjs`. Scheduled scan: `scripts/lookback.mjs` then `scripts/emit-retro.mjs` for the Cursor Automation, or `scripts/post-retro.mjs` on other hosts ([pipeline.md](references/pipeline.md)). Prompts: [cursor-automation.md](references/cursor-automation.md), [grok-bot-routine.md](references/grok-bot-routine.md).

A run event ([change-pipeline](../../shared/change-pipeline.md#learn-from-significant-events)) is input too: harvest cannot see decisions, so read them from the thread, diff, or verdict. Propose before writing.

## 1. Prioritize

- Lookback `report.findings` first, then clusters with a `proposal`, then other opportunities
- Add hits harvest cannot see (tool gaps, workarounds)

## 2. Frame

Root cause ([chase-root-cause](../../shared/chase-root-cause.md)); evidence = excerpt, `source_id`, `turn`; scope = this repo · all repos · this user · this org.

## 3. Safety (default complex)

| Tier | When | Ship |
| --- | --- | --- |
| `safe` | One existing rule or AGENTS.md line; wording only; no skill, script, hook, schema, harvest, adapter, or test change | PR; auto-merge when checks are green |
| `complex` | Skill, script, hook, schema, new file, multi-file, hook/error kinds, or unsure | GitHub issue or draft PR; human shapes |

Script: `scripts/lib/safety.mjs`. Unsure → `complex`. `report.ship` is `safe-pr` only when every finding is `safe`; else `issue-or-draft`.

## 4. Destinations (every finding)

| Path | Do |
| --- | --- |
| Local | Install in the consuming repo or user setup (`AGENTS.md`, `.ai/rules`) |
| Public-AI | Issue (complex) or PR (safe; draft if complex) so every consuming AI benefits |

Offer both in the issue/PR body. Artifact table: [examples.md](references/examples.md). Complex findings from one pass: [learn_retro-findings.md](references/learn_retro-findings.md). Edit owners before adding files.

## 5. Privacy · apply

Generic → public artifact. Person- or employer-specific → private. Memory holds only what Public-AI cannot: a lesson that lands here is never also saved to memory; delete any memory entry it now covers. Never commit real transcripts. One commit per change; run repo checks. Report ≤ 8 lines.

Automation rules (retro): [cursor-automation](references/cursor-automation.md). Shared: [automations](../../shared/automations.md).
