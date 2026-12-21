# Recoverable medium and high risk pipeline

Date: 2026-12-20
**Branch:** `cursor/recoverable-risk-pipeline-05f4`
**Status:** implemented on the branch

## Context

Turn the recorded plan into pack rules and skills so the pipeline can carry medium and high risk changes with recoverability. Kickoff is the request. Confirmed by the kickoff author. Do not push `main`. Do not merge.

Scan found existing homes: `repo/ai-risk/` (tiers, shipping, merge policy), `verify-change`, `verify-database`, `monitor`, `deploy`, `shared/secure-by-default.md`, `shared/dark-endpoint.md`. `repo/ai-health/` is the AI-files health suite, not change-risk. Extend those files. One sequence rule holds the four steps.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Sequence home | `shared/recoverable-change.md` | Duplicate the four steps into every skill |
| AGENTS.md | Unchanged. Pointer lives in `shared/pack-rules-index.md` | Grow the eager entry file |
| Backup check | Skip when `.ai/environments.json` is absent | Fail this pack, which has no deployed app |
| Default-deny check | SQL tables: RLS on, no DISABLE, no GRANT to anon or public unless `.ai/secure-opt-in.json` | Trust AI assurances |
| Open items | Record on `dark-endpoint.md` and `secure-by-default.md` | Decide dark deploy, per-endpoint pages, or JIT credentials |

## Criteria

| Id | Requirement |
| --- | --- |
| AC-1 | Recoverable-change names the four-step sequence, fix-forward, and the deploy model |
| AC-2 | Risk tiers name function changes as medium and migrations as high, plus data-loss concerns |
| AC-3 | Shipping keeps preview-before-merge; merge policy requires a human reviewer on extremely risky changes |
| AC-4 | Verify skills require the isolated local bubble and the three evidence kinds |
| AC-5 | Monitor stays read-only except an isolated fake or test account |
| AC-6 | Secure-by-default names whitelist, anonymous floor, JIT as open, and the default-deny check |
| AC-7 | Dark-endpoint records the open questions and does not decide them |
| AC-8 | Default-deny check fails CREATE TABLE without row security, DISABLE, and GRANT to anon or public |
| AC-9 | Backup-evidence check fails a medium or high change whose declared environments lack schema and data backup |
| AC-10 | Copies stay in sync; AGENTS.md does not grow |
| AC-11 | Change-pipeline and pack-rules-index point at recoverable-change |

## Out of scope

- Merge, push to `main`, force-push
- A separate staging stage
- Deciding the open questions
- Changing `repo/ai-health/`
