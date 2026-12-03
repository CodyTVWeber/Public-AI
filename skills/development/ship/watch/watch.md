---
name: watch
description: Watch a PR/MR before merge until its pipeline is green and review threads are quiet; fix real failures, report threads, never merge. Ends when merged or closed; deploy is a later phase. Use for "watch the MR/PR", /watch, or the watch phase of plan-implement-review-watch.
argument-hint: "<number> [fix-comments=simple|yes|no] [max-time=8h]"
---

# Watch

Self-paced loop on one PR/MR, pre-merge only: the whole PR/MR, not just the pipeline. Never tracks the target-branch pipeline or a deploy ([`deploy`](../deploy/deploy.md) does). Host CLI: `gh` or `glab`. Orchestrator supplies branch and clone path; verify `git branch --show-current` before any git write.

## Each tick (read-only)

- Run `skills/development/chains/plan-implement-review/scripts/mr-watch.sh <n>`: it snapshots everything on the PR/MR (pipeline, head sha and who pushed, threads and who spoke last, general notes, title, description, ticket keys, target, labels, draft, reviewers, approvals, conflicts, behind target, Sonar gate) and diffs against the last tick. Never poll the pipeline alone, and never hand-roll a snapshot or loop script in its place
- Run it from the repo clone (the forge CLI needs it). A tick that errors or returns non-JSON stops the loop and reports; never count it as quiet
- `actions` empty → sleep `next_wait_s`. Otherwise act per class below; kinds and details: [watch-changes](references/watch-changes.md)
- `done: true` → stop (below). Helpers: `ci-failure-tail.sh <n> [job]`, `triage-comments.sh <n>`, `mr-state.sh <n>` (core state, `next`)
- Exit 3 = CLI missing or unauthenticated: stop, tell user
- A watch (re)start never skips the first-tick actions: its first tick is `mr-watch.sh <n> --reset`, which reports every open actionable thread and general note (unresolved, last note not ours, not a bot). Gaps between watch runs are expected; reviewers comment while no watch runs, and this covers them

## React

| `actions` has | Do |
|---|---|
| `fix_ci`, looks like a flake | Read `ci-failure-tail.sh`, retry once |
| `fix_ci`, real (also a failed quality gate) | Hand log to the implementer (same agent), re-run review regression gate, push. Counts as a fix round |
| `triage_comments` | Triage (below). A thread whose last note is ours waits on a human: no action. A reopened thread (`thread_reopened`) is open work; `resolved_fix_failed` → reopen, reply, fix. General notes are hard: ask in a new note ([Hard flow](references/comment-triage.md#hard-flow)) |
| `integrate` | Someone else pushed: `git fetch`, merge the remote branch into the clone, re-run the regression gate. Behind or conflicts: `skills/development/chains/plan-implement-review/scripts/integrate-plan.sh origin/<base>` (order: `--strategy`, `PIR_INTEGRATE`, `.ai/integrate`, user `public-ai/integrate`, default merge). Run its `command` only when strategy is merge or the user said so; rebase always asks first. Stacked branch: merge the parent into the child. Stack: `integrate-plan.sh` reads it from the forge via `stack-discover.sh` (pass `--stack b1,b2,...` only to override); plans only the bottom N (default 3), the rest come back `deferred`. Never force-push |
| `replan` | Title, description, ticket key, or target changed: re-read the plan against the new ask, tell the user what moved, ask before changing scope |
| `report_only` | Report in ≤3 lines (labels, draft, reviewers, approvals, green pipeline) |
| Push rejected / remote force-updated | Never force-push. Backup branch, reset to remote, cherry-pick new commits, recheck, push fast-forward |
| Evidence changed | Re-upload; refresh Where, Diagram, Proof, and Try it in the description |
| `snapshot.bot_count` > 0 | Report counts; fix only findings inside this diff |

## Comment triage

`fix-comments=simple` (default) | `yes` | `no`. On `triage_comments` run `triage-comments.sh <n>`, then follow [comment-triage](references/comment-triage.md): simple → fix, reply, resolve the thread, hard → ask the user on the thread ([Hard flow](references/comment-triage.md#hard-flow)), then keep watching for the reply; unsure → hard. Counts toward the 2 fix rounds.

## Cadence and budget

| Item | Rule |
|---|---|
| End time | `max-time=` (default `8h`); no unbounded loop: [loop-limits](../../../../rules/loop-limits.md) |
| Adaptive wait | Any change (push, note, pipeline, state) → next tick in 1 min. Each quiet tick adds 30 s (60, 90, 120, ...). Cap: 5 min while a pipeline runs or our push is pending; 20 min when green and waiting on humans. `mr-watch.sh` computes it as `next_wait_s` (flags `--min`, `--max-running`, `--max-idle`, `--step`); never hand-pick the interval |
| Fix rounds | Max 2, separate from the implement loop's 3. Still red → hand off with failing log |
| Quiet ticks | Say nothing. Report only state changes, ≤3 lines |

## Stop when

`done: true` (merged or closed: hand a merged PR to `deploy`, claim nothing about deploy; or pipeline green with zero unresolved human threads → report "ready for review"), user says stop, `max-time` reached (report state and what is pending, never reschedule), or budget spent. A wakeup that fires after stop: one read-only check, end, do not reschedule.

## Never

- Merge, approve, mark ready, force-push, or push a target merge-in without being asked
- Resolve a hard or decision thread, a thread with a question awaiting the human, or any thread without a pushed fix and reply (simple-fixed threads: [comment-triage](references/comment-triage.md)); never re-resolve a thread a human reopened without a new fix
- Post externally without an attribution prefix (e.g. `🤖 _Posted by <AI assistant> (AI) on behalf of @<user>_`)
- Re-title with a second `Draft:` prefix (`--draft` already adds it)

## Report

PR/MR URL · last pipeline state · comments auto-fixed (n) · resolved (n) · awaiting human (n, who) · fix rounds used.
