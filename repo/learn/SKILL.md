---
name: learn
description: Turn correction, frustration, disagreement, and rework signals into durable public AI artifacts. Consumes opportunity JSONL from any source, live harvest, or lookback stdout.
argument-hint: "[opportunity JSONL | transcript path]"
---

# Learn

Input: opportunity JSONL (one record per line), lookback stdout JSON, or a live transcript when no file is given. No transcript path → run `scripts/harvest.mjs` on the host transcript or last user turn; wrap hits with `scripts/lib/opportunity.mjs`. Periodic scans: `scripts/lookback.mjs` ([pipeline.md](references/pipeline.md)).

## 1. Prioritize

- Clusters with non-null `proposal` first (`public-ai-files` targets)
- Then standalone opportunity records by kind: correction, disagreement, frustration, rework
- Add hits harvest cannot see (tool gaps, workarounds)

## 2. Frame each learning

| Field | Content |
|---|---|
| Root cause | One line ([chase-root-cause](../../shared/chase-root-cause.md)) |
| Evidence | `excerpt`, `source_id`, `turn` |
| Scope | This repo · all repos · this user · this org |

## 3. Pick the artifact ([muscles-and-skeleton](../../shared/muscles-and-skeleton.md))

| Learning type | Artifact | Where |
|---|---|---|
| Mechanical miss | Script, lint, or hook (+ test) | Owning script |
| Always-on behavior | Rule | `shared/` or private rules |
| Procedure gap | Skill edit | Owning skill |
| Repo fact | `AGENTS.md` line | That repo |
| Private fact only | Host memory after ask | Host memory |

Edit existing owners before new files. Examples: [examples.md](references/examples.md).

## 4. Privacy ([PRIVACY.md](../PRIVACY.md))

Generic → public artifact. Employer- or person-specific → private rules or work-repo `AGENTS.md`. Never commit real transcripts in this repo.

## 5. Apply and report

Read-back table unless `yolo` / low-risk. One commit per change; run repo checks. Report: paths, commits, skips, human steps (≤ 8 lines).