---
name: watch
description: Watch a PR/MR before merge until its pipeline is green and review threads are quiet; fix real failures, report threads, never merge. Ends when merged or closed; deploy is a later phase. Use for "watch the MR/PR", /watch, or the watch phase of plan-implement-review-watch.
argument-hint: "<number> [fix-comments=simple|yes|no] [max-time=8h]"
---

# Watch

Self-paced loop on one PR/MR, pre-merge only: PR pipeline and review threads. Never tracks the target-branch pipeline or a deploy ([`deploy`](../deploy/deploy.md) does). Host CLI: `gh` or `glab`. Orchestrator supplies branch and clone path; verify `git branch --show-current` before any git write.

## Each tick (read-only)

- `skills/development/chains/plan-implement-review/scripts/mr-state.sh <n>` → JSON; act on `next`
- `threads.human_unresolved` already drops system notes and bot summaries; `triage-comments.sh <n>` (beside `mr-state.sh`) tags each thread `simple` or `hard`
- Helpers: `ci-failure-tail.sh <n> [job]` (failed job log tail), `branch-behind.sh origin/<target>` (after `git fetch origin <target>`)
- Exit 3 = CLI missing or unauthenticated: stop, tell user

## React

| `next` / seen | Do |
|---|---|
| `wait` | Wait |
| `fix_ci`, looks like a flake | Read `ci-failure-tail.sh`, retry once |
| `fix_ci`, real | Hand log to the implementer (same agent), re-run review regression gate, push. Counts as a fix round |
| `reply_threads` | Triage (below) |
| `threads.bot_count` > 0 | Report counts; fix only findings inside this diff |
| `rebase_needed` | `skills/development/chains/plan-implement-review/scripts/integrate-plan.sh origin/<base>` (order: `--strategy`, `PIR_INTEGRATE`, `.ai/integrate`, user `public-ai/integrate`, default merge). Run its `command` only when strategy is merge or the user said so; rebase always asks first. Stacked branch: merge the parent into the child. Stack: `--stack b1,b2,...` plans only the bottom N (default 3); the rest come back as `deferred`, left alone (deep stacks burn tokens; the parent merges up when the lower MRs land). Never force-push |
| Push rejected / remote force-updated | Never force-push. Backup branch, reset to remote, cherry-pick new commits, recheck, push fast-forward |
| Evidence changed | Re-upload; refresh Where, Diagram, Proof, and Try it in the description |
| `done` | Stop (below) |

## Comment triage

`fix-comments=simple` (default) | `yes` | `no`. On `reply_threads` run `triage-comments.sh <n>`, then follow [comment-triage](references/comment-triage.md): simple → fix and reply, hard → report to the user; unsure → hard. Counts toward the 2 fix rounds.

## Cadence and budget

| Item | Rule |
|---|---|
| End time | `max-time=` (default `8h`); no unbounded loop: [loop-limits](../../../../rules/loop-limits.md) |
| Running pipeline | Wake ~5 min later |
| Green, waiting on humans | ≥20 min |
| Fix rounds | Max 2, separate from the implement loop's 3. Still red → hand off with failing log |
| Quiet ticks | Say nothing. Report only state changes, ≤3 lines |

## Stop when

`next` is `done` (merged or closed: hand a merged PR to `deploy`, claim nothing about deploy; or pipeline green with zero unresolved human threads → report "ready for review"), user says stop, `max-time` reached (report state and what is pending, never reschedule), or budget spent. A wakeup that fires after stop: one read-only check, end, do not reschedule.

## Never

- Merge, approve, mark ready, force-push, or push a target merge-in without being asked
- Resolve a thread a person opened, unless asked
- Post externally without an attribution prefix (e.g. `🤖 _Posted by <AI assistant> (AI) on behalf of @<user>_`)
- Re-title with a second `Draft:` prefix (`--draft` already adds it)

## Report

PR/MR URL · last pipeline state · comments auto-fixed (n) · awaiting human (n, who) · fix rounds used.
