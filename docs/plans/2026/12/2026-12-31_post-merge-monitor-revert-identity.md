# Plan: Post-merge monitor revert identity + smoke URL

**Date:** 2026-12-31
**Branch:** `cursor/post-merge-monitor-revert-identity-c7bc`
**Status:** Ready for review
**Risk tier:** Pack `risk: none`. Restores failure revert + clarifies deploy URL contract.

## Context

tech-learning run 52993896230: revert died on missing git author. Automations later swapped revert for intake signal; restore revert with identity, keep signal. Deploy `url` was ambiguous (probe path vs site root).

## Why this approach

Local bot `user.name` / `user.email` before `git revert`. Document write permissions callers must grant. Smoke joins safely; adapter prefers `PRODUCTION_APP_URL` as JSON `url`.

## Slices

| Name | Concept | Owned paths |
| --- | --- | --- |
| revert-identity | openRevert + run wiring + permissions docs + dry-run test + smoke URL | `development/ship/post-merge-monitor/**`, `.github/workflows/post-merge-monitor.yml`, `repo/setup-repo/assets/ci/github-post-merge-monitor.yml`, this plan |

## Concrete steps

1. Restore `openRevert.mjs` with bot identity; wire into `run.mjs` with emit-failure.
2. Document permissions; assert in workflow-shape tests.
3. Dry-run / temp-repo revert fixture + forced-fail run test.
4. `joinSmokeUrl` + SKILL contract (`url` = site root); adapter prints site root.

## Criteria

| Id | Criterion |
| --- | --- |
| AC-1 | Bot identity before revert |
| AC-2 | Write permissions declared and documented |
| AC-3 | Forced-fail dry-run / fixture covers revert |
| AC-4 | Site-root URL contract + safe join |
| AC-5 | Vendor specificity `--all` exits 0 |

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy, critical | AC-1–AC-4 | `node --test` post-merge-monitor exits 0 | test |
| system | happy | AC-5 | `repo/check-vendor-specificity.sh --all` exits 0 | test |

## Out of scope

Auto-merge of `monitor-revert`; consumer merges.
