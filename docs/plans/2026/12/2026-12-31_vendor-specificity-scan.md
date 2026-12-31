# Plan: Vendor-specificity scan

**Date:** 2026-12-31
**Branch:** `cursor/vendor-specificity-scan-c7bc`
**Status:** Ready for review
**Risk tier:** This pack `risk: none`. Adds a CI/hook gate; no runtime product change.

## Context

Cody: keep Public-AI generic with a scan for vendor-specific information, next to privacy.

## Approach

Node ESM scanner beside privacy under `repo/`. One config file holds every denylist pattern (the only place vendor names may appear). CI runs `--all` on every PR and push to main inside `privacy.yml`. Hooks run `--staged` / `--all`.

## Slices

| Name | Concept | Owned paths |
| --- | --- | --- |
| vendor-scan | Scanner, config, tests, CI/hooks, rule docs | `repo/check-vendor-specificity*`, `repo/vendor-patterns.json`, `.github/workflows/privacy.yml`, `repo/install-hooks.sh`, `shared/vendor-neutral.md`, `AGENTS.md`, indexes |

## Criteria

| Id | Criterion |
| --- | --- |
| AC-1 | CI runs the scan on every PR and push to main |
| AC-2 | One config file holds patterns; scan excludes it |
| AC-3 | Path and inline allowlist require a reason |
| AC-4 | Unit tests cover hits, allowlist, config exclusion (no network) |
| AC-5 | Rule documented; pack stays vendor-neutral |

## Out of scope

- Merging this PR
- Rewriting locked BaaS cite ACs in secure-by-default
- Expanding forge helpers beyond GitHub and GitLab
