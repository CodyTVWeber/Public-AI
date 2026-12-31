# Plan: layered architecture checker

**Branch:** `cursor/check-architecture-59e8`
**Request:** cloud kickoff — generic deterministic architecture checker for feature groups
**Confirmed by:** kickoff author

## Goal

Ship `shared/check-architecture.mjs` (0 npm deps) that consumers run via `public-ai-sync`, enforcing layered reusable feature groups without cycles.

## Scope

- Reuse import parse/resolve from `check-import-cycles_*`; add markdown link edges
- Config `.ai/architecture.json` (consumers); this pack: `shared/architecture.json` (root `.ai/` not in `repo/root.allow`)
- Findings: group cycles, upward deps, single-user parts, co-used clusters, loose sprawl, unused
- Fixtures + tests; optional `release-pipeline architecture`; sync tool entry
- Public-AI self-config advisory until findings cleared; do not fix findings here

## Out

- Repo size / LOC auditors
- Hard CI gate for Public-AI self-run
- ai-health sweep list (no check list on main; follow-up)

## Verification

- `shared/tests/check-architecture.test.mjs` covers clean, cycle, upward, single-user, cluster, sprawl, unused, md links, bad config
- Required repo checks from kickoff
