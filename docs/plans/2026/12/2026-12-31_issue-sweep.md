# Plan: weekly issue sweep

Date: 2026-12-31
Request: kickoff (cloud) — add deterministic issue signals to Monday `ai-health --sweep`
Aligned: yes (kickoff complete)

## Goal

Issues reveal how the repo is used. Each weekly sweep summarizes them into `repo-health.json` and the `repo-health: weekly sweep` issue body. Advisory only.

## In

- Fetch all issues via GitHub REST (`GITHUB_TOKEN` / `GH_TOKEN`); injectable for offline tests; exclude PRs
- Signals: open/closed, by label, opened/closed in 7d and 28d, stale ≥21d, title-dupe clusters, area map (folders/skills/chains), automation vs human, hotspot overlap when complexity output is available
- Wire into existing `--sweep` report + issue upsert (no second upsert)
- Docs next to sweep; tests with fixtures

## Out

- AI judges; failing the job on issue signals; second scheduled workflow; second issue upsert; unrelated check wiring

## Approach

- Modules under `repo/ai-health/` (Node ESM, 0 deps), same pattern as size/sprawl
- Fetch skipped gracefully when no token (dry-run offline stays exit 0)
- Complexity: optional `analyzeRepo` when `shared/complexity.json` or `.ai/complexity.json` exists; else empty overlap
- Register as part of `--sweep` (like size/sprawl); `sweep_checks` stays shell-check list; schema forbids extra job keys

## Slices

1. Fetch + analyze + body helpers + tests
2. Wire sweep report/issue/docs/workflow env
3. Verify required checks

## Verification

- Fixture tests: counts, stale, dupes, areas, PR exclusion
- `node repo/ai-health/ai-health.mjs --sweep --dry-run` offline (no token → issues skipped)
- Listed kickoff checks
