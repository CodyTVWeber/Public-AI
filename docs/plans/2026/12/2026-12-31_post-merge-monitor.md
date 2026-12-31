# Plan: Post-merge deploy + monitor in Public-AI

**Date:** 2026-12-31
**Branch:** `cursor/post-merge-monitor-c7bc`
**Status:** Ready for review
**Risk tier:** High for consumers that add `.github/workflows/` callers; pack change itself is reusable workflow + scripts + docs. Cloud agent does not merge consumer PRs. This pack: `risk: none`.

## Context

Kickoff: lift bolt-jojos PR #548 post-merge monitor into Public-AI as a generic piece consumers pull through the existing dependency/library path. Align: `docs/align/post-merge-monitor/` (scratch). `Aligned: yes`. `Confirmed by:` kickoff author. `assess.sh` → `suggest_align: false`.

Consumer delivery today: `public-ai-sync` fills gitignored `.public-ai/` and links skills/docs; CI templates live under `repo/setup-repo/assets/ci/` for copy-in. Reusable GitHub workflows run from this pack repo via `uses:`.

## Why this approach

Reusable `workflow_call` + env-driven Node scripts under `development/ship/post-merge-monitor/` match the spoken ship domain and keep product identifiers out of the pack. Caller template copies like other CI assets. Skills/docs update on the next `public-ai-sync` bump; the Actions `uses:` pin delivers the workflow/scripts revision.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| monitor-core | Generic scripts, tests, reusable workflow, caller template, ship/chain docs | ~700 app+support / ~150 test / ~120 docs | none | `development/ship/post-merge-monitor/**`, `.github/workflows/post-merge-monitor.yml`, `repo/setup-repo/assets/ci/github-post-merge-monitor.yml`, `development/ship/monitor/monitor.md`, `development/ship/deploy/deploy.md`, `development/ship/README.md`, `development/chains/align-to-monitor/**`, `AGENTS.md`, this plan |

## Concrete steps

1. Scripts: env-driven config; deploy match; Netlify wait (skippable); smoke GETs; Supabase health compare (skippable, GET-only); report; revert decision + open revert; run CLI.
2. Tests: `node --test` for deploy match, health compare, smoke body, revert decision (no network).
3. Reusable workflow: `workflow_call` (+ dispatch for wiring); checkout pack; map inputs/secrets to env; run `run.mjs`.
4. Caller template under `repo/setup-repo/assets/ci/`.
5. Docs: monitor/deploy/README + align-to-monitor chain note the Actions post-merge path (intake → … → merge → deploy → monitor).
6. AGENTS.md pointer to the ship kit.

## Monitoring plan

No runtime change in this pack: monitoring skipped. The change *is* the consumer monitor. Pack CI proves unit tests + workflow shape only.

## Criteria

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | Reusable workflow with inputs/secrets | monitor-core | spec |
| AC-2 | Netlify production `commit_ref` wait; skippable | monitor-core | spec |
| AC-3 | Smoke GETs with shell/error markers | monitor-core | spec |
| AC-4 | GET-only Supabase log compare; skippable | monitor-core | spec |
| AC-5 | Summary + PR comment; `monitor-revert` PR; ping owner | monitor-core | spec |
| AC-6 | Unit tests, no network | monitor-core | spec |
| AC-7 | Caller template; no consumer ids in pack | monitor-core | spec |
| AC-8 | Skill/chain docs name the Actions path | monitor-core | spec |

## Verification

No runtime change: pyramid skipped for product UI. Writer=`test` gate: unit tests for decision logic + workflow declares `workflow_call`.

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy, critical | AC-1–AC-6 | `node --test` on post-merge-monitor tests exits 0 | test |
| system | happy | AC-7, AC-8 | Template + docs present; pack defaults omit consumer ids | test |

## Out of scope

- Merging this PR or any consumer PR
- Auto-merging `monitor-revert`
- Non-GitHub forges
- Live Netlify/Supabase calls from pack CI
