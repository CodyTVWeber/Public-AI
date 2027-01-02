---
name: watch
description: Watch a PR/MR until merged or closed; keep it mergeable while held; fix real failures with usage-aware backoff; never merge. Event-driven. Use for "watch the MR/PR", /watch, scheduled babysit (/watch-mr-pipeline), or when a chain names watch.
argument-hint: "<number> [fix-comments=simple|yes|no] [max-time=8h]"
---

# Watch

Stay on one PR/MR (or stack) until it merges or closes. Never end at handed off, held for review, waiting on checks, or green/ready. Pre-merge only; never tracks the target-branch pipeline or a deploy ([`deploy`](../deploy/deploy.md) does). Host CLI: `gh` or `glab`. Orchestrator supplies branch and clone path; verify `git branch --show-current` before any git write. A failed check named in the request `## Testing Strategy` is a real `fix_ci`. Depth: [tier-depth](../../../shared/tier-depth.md) (`fast` skips). Repo-level backstop: [Repo-level](#repo-level).

## Run

- Event-driven only. Subscribe to PR/CI events for this PR/MR (and keep them until merge/close). No busy polling, no sleep loops, no agent run while nothing changed. Host with no event tools: `watch-loop.sh … --once` plus `--exit-on pipeline-terminal,human-comment` (first pass also `--reset`); never invent a tighter poll
- Start the turn the PR/MR is open and verified, unasked
- `mr-watch.sh` / `watch-loop.sh` stdout: one JSON line per event. `change` → [React](#react); kinds: [watch-changes](references/watch-changes.md). `done: true` means merged or closed only. Helpers: `ci-failure-tail.sh`, `triage-comments.sh`, `mr-state.sh` (`next: ready` = green and quiet, still watching)
- Unexpected loop end → restart same turn with `--reset`

## React

| Signal | Do |
|---|---|
| `fix_ci`, capacity / infra / flake | Read `ci-failure-tail.sh`; retry with [Backoff](#backoff) |
| `fix_ci`, real (also a failed quality gate) | Same agent fixes, regression gate, push. Counts as one attempt on that failure signature ([Backoff](#backoff)) |
| `triage_comments` | [Comment triage](#comment-triage). Last note ours → waiting on human: no agent run. Reopened / `resolved_fix_failed` → open work |
| `integrate` / behind / conflicts | Merge default (or parent) in without asking: `integrate-plan.sh` / `stack-after-squash.sh`; plain push. Never force-push |
| `replan` | Scope moved: tell the user, ask before changing scope |
| `report_only` / green quiet | Report ≤3 lines; keep watching. Ready waiting only on human merge → tell once, then no agent runs until a wake event |
| Push rejected / remote force-updated | Never force-push. Backup, reset to remote, cherry-pick, recheck, fast-forward push |
| Evidence changed | Re-upload; refresh Where, Diagram, Proof, Try it |

## Held

While open and held (review, checks, or green waiting on merge):

- Merge the default branch in when behind; resolve conflicts without asking
- Retry capacity/infra with [Backoff](#backoff); fix real failures under the signature cap
- Keep threads answered (simple fix+resolve; hard → ask on the thread)
- Tell the human only when truly blocked, or when ready and waiting only on their merge
- Waiting only on a human → no agent runs until push, default-branch change, or human comment

## Backoff

Usage-aware. Same rules for per-PR watch and [Repo-level](#repo-level).

| Rule | Value |
|---|---|
| Drive | Event-driven only; no polling while nothing changes |
| Retry / fix spacing | Exponential: 5m → 15m → 1h → 4h |
| Cap | 3 fix attempts per failure signature per PR/MR |
| After cap | Stop fixing that signature; report once; wake again only on a new push, a default-branch change, or a human comment |
| Human-only hold | No agent runs |

`max-time=` (default `8h`) still bounds a single watch engagement: [loop-limits](../../../shared/loop-limits.md).

## Quality gate

Resolve with `development/build/verify-change/scripts/verify-change_resolve.sh`. Skip when `default_chain` omits `watch`. `quality_gate`: `auto` → CI log; `local` → declared `gate`; `dispatch` → trigger `ci_workflow` (or run `gate` and record manual CI). Duplication that copies production code → reuse through a parameter or seam; never add a duplication exclusion.

## Comment triage

`fix-comments=simple` (default) | `yes` | `no`. On `triage_comments` run `triage-comments.sh <n>`, then [comment-triage](references/comment-triage.md): simple → fix, reply, resolve; hard → ask on the thread and keep watching; unsure → hard. Ours = attribution prefix, never author name.

## Stop when

Only: merged or closed (`done: true` → hand merged PR to `deploy`, claim nothing about deploy; stack → [Stack](#stack)), user says stop, or `max-time` / engagement budget. Never stop for green, ready for review, held for review, waiting on checks, or hand-off after a fix-cap report. Wakeup after stop: one read-only check, end, do not reschedule.

## Repo-level

Every repo also has a standing, event-driven check watch. Per-agent PR/CI subscriptions alone are not enough.

| Event | Scope | Action |
|---|---|---|
| `ci-failed` | All open PRs/MRs and the default branch | Wake watch; apply [React](#react) and [Backoff](#backoff) |
| `pr-opened` | This repo | Enroll that PR/MR into watch until merge/close |

No busy polling. Scaffold for new repos: [setup-repo repo watch](../../../repo/setup-repo/assets/watch/repo-watch.md).

## Stack

`--stack-from`: keep open MRs after one merges. Merged k → hand to `deploy` when in phase; same tick advance to k+1 (merge target / `stack-after-squash.sh`), plain push, keep watching. Stop when the top merges or closes, or `max-time`. Root merged → `{event: advance}`; root closed or no child → error. Still never merge, approve, or mark ready.

## Never

- End watch at handed off, held for review, waiting on checks, or green/ready
- Merge the PR/MR, approve, mark ready, or force-push without being asked (merging the target into the branch is not asked: always do it)
- Poll while nothing changed; burn agent runs on a human-only hold
- Exceed 3 fix attempts on one failure signature without a new wake event
- Resolve a hard or decision thread, a question awaiting the human, or any thread without a pushed fix and reply; never re-resolve a human-reopened thread without a new fix
- Post externally without an attribution prefix
- Re-title with a second `Draft:` prefix

## Scheduled mode

Alias `/watch-mr-pipeline`. Same Never, Stop, React, Held, Backoff, merge-in. Prefer host PR/CI events. Timer or `watch-loop.sh --once` only when the host has no event wake. Mechanical fixes only. Merge target in without asking when author is not a bot owning its branch, clone clean, fewer than 3 merges this watch, user did not say "no merge". Delete leftover jobs for merged/closed PRs/MRs. Automations: [automations](../../../shared/automations.md).

## Report

PR/MR URL · pipeline · awaiting human (who) · signature attempts used · backoff step · repo-level enrollment.
