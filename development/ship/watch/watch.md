---
name: watch
description: Watch a PR/MR before merge until its pipeline is green and review threads are quiet; fix real failures, report threads, never merge. Ends when merged or closed. Use for "watch the MR/PR", /watch, scheduled babysit (/watch-mr-pipeline), or when a chain names watch.
argument-hint: "<number> [fix-comments=simple|yes|no] [max-time=8h]"
---

# Watch

Scripted loop (`watch-loop.sh`) over one PR/MR or a stack, pre-merge only: the whole PR/MR, not just the pipeline. Never tracks the target-branch pipeline or a deploy ([`deploy`](../deploy/deploy.md) does). Host CLI: `gh` or `glab`. Orchestrator supplies branch and clone path; verify `git branch --show-current` before any git write. Runs alone on one PR. A chain may place it in any order. A failed check named in the request `## Testing Strategy` is a real `fix_ci`. Scheduled babysit: [Scheduled mode](#scheduled-mode). Watch depth: [tier-depth](../../../shared/tier-depth.md) (`fast` skips).

## Run

- Start `development/ship/watch/scripts/watch-loop.sh <n | --stack-from <branch>> --max-time <T>` once, in the background, from the repo clone (the forge CLI needs it). It runs `mr-watch.sh` per PR/MR (the whole stack when given `--stack-from`, re-discovered each pass), sleeps `next_wait_s`, and exits on a change only when `--exit-on` names it. Never write a loop, snapshot script, or interval yourself; never watch a hand-picked PR/MR list
- Read its stdout: one JSON line per event. `change` (`number`, `actions`, `changes`, `done`) → act per class below; kinds and details: [watch-changes](references/watch-changes.md). `end` → stop (below). `wait` with `warning` → a tick was skipped after a transient forge error (connection reset, timeout, 5xx, 429; retried 3 times first); keep going, note it. `error` or non-zero exit (3 = not a repo, CLI missing, or unauthenticated; 1 = forge unreachable for 3 consecutive passes) → report, never count as quiet
- Start the turn the PR/MR is open and verified, unasked; never wait for the user to ask "are you watching?"
- Host wakes only on process exit: run `watch-loop.sh ... --once` per tick (first call also `--reset`), emit `wait` → sleep `next_wait_s`, run again
- Ticks outlive the turn: schedule the next `--once` run (recurring wakeup) before ending any turn, including a `Your move:` turn. Only `end`, `done: true`, stop, or `max-time` cancels it
- Wake the host on a human comment or at pipeline end: first start `--reset --exit-on pipeline-terminal,human-comment`. On `exit`, act (`reason: human_comment` = a person wrote; answer it before anything else), then restart without `--reset`; drop `pipeline-terminal` once the pipeline has ended. Never hand-poll with `sleep`
- A loop that ended unexpectedly (crash, killed, host restart) is restarted the same turn, with `--reset`: its first pass reports every open actionable thread and general note (unresolved, last note not ours, not a bot). Gaps between runs are expected; reviewers comment while no watch runs, and this covers them
- Per-PR/MR single tick, read-only: `mr-watch.sh <n>` (snapshots pipeline, head sha and who pushed, threads and who spoke last, general notes, title, description, ticket keys, target, labels, draft, reviewers, approvals, conflicts, behind target, Sonar gate; diffs against the last tick). Helpers: `ci-failure-tail.sh <n> [job]`, `triage-comments.sh <n>`, `mr-state.sh <n>`

## React

| `actions` has | Do |
|---|---|
| `fix_ci`, looks like a flake | Read `ci-failure-tail.sh`, retry once |
| `fix_ci`, real (also a failed quality gate) | Hand log to the implementer (same agent), re-run review regression gate, push. Counts as a fix round |
| `triage_comments` | Triage (below). A thread whose last note starts with our attribution prefix waits on a human: no action. "Ours" is the prefix, never the author name (agents post with the human's token, so the MR author's own unprefixed comments are human work). Every tick re-reads all unresolved threads; the first tick reports every open one. A reopened thread (`thread_reopened`) is open work; `resolved_fix_failed` → reopen, reply, fix. General notes are hard: ask in a new note ([Hard flow](references/comment-triage.md#hard-flow)) |
| `integrate` | Someone else pushed: `git fetch`, merge the remote branch into the clone, re-run the regression gate. Behind or conflicts: `development/shared/forge/scripts/integrate-plan.sh origin/<base>` (order: `--strategy`, `PIR_INTEGRATE`, `.ai/integrate`, user `public-ai/integrate`, default merge). Always merge: run its merge `command` (repo strategy; default merge commit; never force-push) without asking, re-run the regression gate, then plain push the branch. Real conflicts: resolve without asking (target's side for removed code, keep both for independent edits). Stacked branch: merge the parent into the child. Parent squash-merged: `development/ship/watch/scripts/stack-after-squash.sh --parent-ref refs/merge-requests/<n>/head` (`refs/pull/<n>/head` on GitHub; also the path when the parent branch was deleted); exit 1 lists `conflicts[]` to keep-both by hand (parent fixes made after the child merged it come from the default) Stack: `integrate-plan.sh` reads it from the forge via `stack-discover.sh` (pass `--stack b1,b2,...` only to override); plans only the bottom N (default 3), the rest come back `deferred`. Never force-push |
| `replan` | Title, description, ticket key, or target changed: re-read the plan against the new ask, tell the user what moved, ask before changing scope |
| `report_only` | Report in ≤3 lines (labels, draft, reviewers, approvals, green pipeline) |
| Push rejected / remote force-updated | Never force-push. Backup branch, reset to remote, cherry-pick new commits, recheck, push fast-forward |
| Evidence changed | Re-upload; refresh Where, Diagram, Proof, and Try it in the description |
| `snapshot.bot_count` > 0 | Report counts; fix only findings inside this diff |

## Quality gate

Resolve the repo with `development/build/verify-change/scripts/verify-change_resolve.sh` (also emits `profile`, `default_chain`, `ui_verify`). Skip this skill when `default_chain` omits `watch`. `quality_gate` picks the source:

| `ci` | Source |
| --- | --- |
| `auto` | CI log (`ci-failure-tail.sh`), not only the pipeline status: a green pipeline can hide a failed or skipped gate. Verify does the same before ready |
| `local` | stdout of the declared `gate` (and `end_gate`). The only auto workflow may be a guardrail; do not wait on a pipeline that never runs the product suite |
| `dispatch` | Trigger `ci_workflow` and wait. If the host cannot dispatch, run the declared `gate` and record that CI is manual |

- Duplication fails because experimental code copies production code: reuse the production code through a parameter or seam, production behavior unchanged. Never add a duplication exclusion

## Comment triage

`fix-comments=simple` (default) | `yes` | `no`. On `triage_comments` run `triage-comments.sh <n>`, then follow [comment-triage](references/comment-triage.md): simple → fix, reply, resolve the thread, hard → ask the user on the thread ([Hard flow](references/comment-triage.md#hard-flow)), then keep watching for the reply; unsure → hard. Counts toward the 2 fix rounds.

## Cadence and budget

| Item | Rule |
|---|---|
| End time | `max-time=` (default `8h`); no unbounded loop: [loop-limits](../../../shared/loop-limits.md) |
| Adaptive wait | Any change (push, note, pipeline, state, draft → ready) resets; each quiet tick adds the step. Ready: 30 s, +30 s, cap 2 min while a pipeline runs or our push is pending, 5 min when green and waiting on humans. Draft: 5 min, +5 min, cap 15 min / 60 min. `mr-watch.sh` computes it as `next_wait_s`; `watch-loop.sh` sleeps the smallest (flags `--min`, `--max-running`, `--max-idle`, `--step`, and `--draft-*` counterparts, accepted by both); never hand-pick the interval |
| Fix rounds | Max 2, separate from the implement loop's 3. Still red → hand off with failing log |
| Quiet ticks | Say nothing. Report only state changes, ≤3 lines |

## Stop when

`done: true` (merged or closed: hand a merged PR to `deploy` with no question asked, claim nothing about deploy; in a stack, same tick move to the next open MR: [Stack](#stack); or pipeline green with zero unresolved human threads → report "ready for review"), user says stop, `max-time` reached (report state and what is pending, never reschedule), or budget spent. A wakeup that fires after stop: one read-only check, end, do not reschedule.

## Stack

With `--stack-from`, `watch-loop.sh` keeps polling the open MRs after one merges. When MR k merges: hand k to `deploy` (when the run's phases include it) and, same tick, advance to k+1: merge the latest target into it (repo strategy; squash-merged parent → `stack-after-squash.sh`), plain push, keep watching. Stop when the top MR merges or closes, or `max-time` hits. When the `--stack-from` root itself is merged, the loop emits `{event: advance, from, to}` and continues from the open MR above it (base is the root branch, or the merged head is its ancestor, as after a squash retarget); root closed or no child → error. A single MR ends at merged. Still never merge, approve, or mark ready.

## Never

- Merge the PR/MR, approve, mark ready, or force-push without being asked (merging the target into the branch is not asked: always do it)
- Resolve a hard or decision thread, a thread with a question awaiting the human, or any thread without a pushed fix and reply (simple-fixed threads: [comment-triage](references/comment-triage.md)); never re-resolve a thread a human reopened without a new fix
- Post externally without an attribution prefix (e.g. `🤖 _Posted by <AI assistant> (AI) on behalf of @<user>_`)
- Re-title with a second `Draft:` prefix (`--draft` already adds it): create with a plain title, and fail on `Draft: Draft:` at create time, not only on re-title

## Scheduled mode

Alias `/watch-mr-pipeline` ("babysit the pipeline"). Same Never, Stop, React, and merge-in rules. Differs only in how ticks run:

- Session-only recurring job (~5 min, off the :00/:30 marks); one tick per wake via `watch-loop.sh ... --once` (or `mr-state.sh` then React). Deletes itself when done or at `max-time`. Report job id and interval once
- Setup: `forge-ctx.sh` (exit 3 → stop); resolve the PR/MR (argument or `pr-find.sh`); `mr-state.sh` must exit 0; no clean local clone → read-only
- Mechanical fixes only (format, lint, unused or missing imports, stale snapshots, one-line type errors). Test-time gate fail → report seconds; never raise `repo/test-times.tsv` ([speed-up](../../../engineering/speed-up/SKILL.md))
- Merge the target into the branch without asking when the author is not a bot owning its branch, the clone is clean, this watch has merged fewer than 3 times, and the user did not say "no merge". Strategy per [commit-and-ship](../../../shared/commit-and-ship.md) (default merge commit; repo config may set squash/rebase)
- Each wake: delete leftover watch jobs for merged or closed PRs/MRs
- Shared automation detect-and-emit: [automations](../../../shared/automations.md)

## Report

PR/MR URL · last pipeline state · comments auto-fixed (n) · resolved (n) · awaiting human (n, who) · fix rounds used.
