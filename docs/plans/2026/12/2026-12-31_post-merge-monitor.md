# Plan: Post-merge deploy + monitor in Public-AI

**Date:** 2026-12-31
**Branch:** `cursor/post-merge-monitor-c7bc`
**Status:** Ready for review
**Risk tier:** High for consumers that add `.github/workflows/` callers; pack change itself is reusable workflow + scripts + docs. Cloud agent does not merge consumer PRs. This pack: `risk: none`.

## Context

Kickoff: lift a consumer post-merge monitor into Public-AI as a generic piece. Correction: pack must stay vendor-agnostic (no host vendor names, APIs, or vendor secret names). Deploy and health are consumer-supplied commands with documented JSON contracts. Align scratch remains uncommitted.

## Why this approach

Reusable `workflow_call` + env-driven Node scripts under `development/ship/post-merge-monitor/` own the stage chain, smoke, thresholds, report, and revert. Consumers plug `deploy_check_command` / `health_sample_command` and map credentials to generic `DEPLOY_TOKEN` / `HEALTH_TOKEN`. Skills/docs update on the next `public-ai-sync` bump; the Actions `uses:` pin delivers the workflow/scripts revision.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| monitor-core | Generic scripts, tests, reusable workflow, caller template, ship/chain docs | ~700 app+support / ~150 test / ~120 docs | none | `development/ship/post-merge-monitor/**`, `.github/workflows/post-merge-monitor.yml`, `repo/setup-repo/assets/ci/github-post-merge-monitor.yml`, `development/ship/monitor/monitor.md`, `development/ship/deploy/deploy.md`, `development/ship/README.md`, `development/chains/align-to-monitor/**`, `AGENTS.md`, this plan |

## Concrete steps

1. Scripts: env-driven config; pluggable deploy check command (skippable); smoke GETs; pluggable health sample command + baseline/sample compare (skippable); report; revert decision + open revert; run CLI.
2. Tests: `node --test` for deploy output parse, health compare, smoke body, revert decision (no network).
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
| AC-2 | Deploy check command; skippable when unset | monitor-core | spec |
| AC-3 | Smoke GETs with shell/error markers | monitor-core | spec |
| AC-4 | Health sample command + baseline/sample compare; skippable when unset | monitor-core | spec |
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
- Live deploy-provider or health-provider API calls from pack CI
