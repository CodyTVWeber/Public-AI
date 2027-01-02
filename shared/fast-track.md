# Fast track

Owner-approved shortcut for a small, simple change (config value, UI copy/i18n, docs). Skips ceremony, never safety.

## Stays

- Every deterministic check in hooks and CI: lint, tests, privacy, size, build
- Post-merge monitor. On failure or degraded/unknown it files an intake signal and does not auto-revert ([post-merge-monitor](../development/ship/post-merge-monitor/SKILL.md))

## Skips

Align, plan, multi-critic AI review, watch.

## Chain

`implement` → scripts plus CI → merge.

## Eligibility

`repo/ai-risk/scripts/fast-track.sh` (or `classify-tier` shape plus this gate). Eligible only when every check holds:

1. Tier is low per [classify-tier](../repo/ai-risk/scripts/classify-tier.sh) / [risk-tiers](../repo/ai-risk/rules/risk-tiers.md)
2. Every touched path matches `fastTrackAllowGlobs` (config values, UI copy and i18n, docs)
3. Diff line count is under `fastTrackMaxLines`
4. Nothing matches the deny set: `protectedPathGlobs` plus `fastTrackDenyGlobs` (dependency manifests and lockfiles, migrations) — auth/security, CI/workflows, and agent rules (`AGENTS.md`, `rules/`) stay in protected paths

Defaults and consumer overrides: [stack-paths](stack-paths.md) / `.ai/stack-paths.json`. Shape reuse and declared code-contract low: [graceful-change](graceful-change.md#contract).

Any miss → full [change-pipeline](change-pipeline.md). Script prints each failing condition and `Change-Path: fast|full` for the PR body or commit trailer. Eligible → depth `fast` in [tier-depth](tier-depth.md); otherwise depth equals the risk tier.

## Record

Put `Change-Path: fast` or `Change-Path: full` on the PR or commit. [derive-evidence](../docs/presentation/public-ai/data/derive-evidence.mjs) counts both. Optional: `Depth: …` from `tier-depth.sh`.
