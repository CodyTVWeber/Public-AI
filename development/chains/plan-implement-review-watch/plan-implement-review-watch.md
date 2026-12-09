---
name: plan-implement-review-watch
description: Orchestrate optional align and ticket, then plan, implement, review, verify, and watch, with optional deploy and monitor, including a capped fix loop. Use for /plan-implement-review-watch and for phases= on this skill. A letter chain is its own skill.
argument-hint: "<task> [phases=align,ticket,plan,implement,review,verify,watch,deploy,monitor] [ticket=X] [no-plan] [implementer=<tier or profile id>] [fix-comments=simple|yes|no] [max-rounds=N] [criteria-count=N] [window=1h] [cadence=10m] [max-time=8h]"
---

# Plan → Implement → Review → Verify → Watch

Orchestrator drives one turn of the flywheel. Each stage is its own skill. Stage order stays, and the result feeds the next turn. Extends [plan-implement-review](../plan-implement-review/) with a [`verify-change`](../../build/verify-change/verify-change.md) stage after review, then watch. Letters: P, I, R, V, W, D, M (PIRVW; APIRVW when align is on; APIRVWDM is the whole turn).

| Phase | Skill | Who runs it |
|---|---|---|
| A0 Align | `align` | Orchestrator, interactive |
| A1 Ticket | `ticket` | Orchestrator, interactive. Skipped when a ticket exists |
| A Plan | `write-plan` (alias `plan`) | Orchestrator |
| B Implement | `implement` | Background agents: feature, plus test and script when the plan names those rows |
| C Review | `review` | Orchestrator (read-only) |
| D Fix | `implement` again | Same implementer, resumed with `review-roundN.md` |
| E Gate | `development/chains/plan-implement-review/scripts/regression-gate.sh` (`review` §4) | Orchestrator |
| V Verify | `verify-change` (alias `verify`) | Orchestrator |
| F Watch | `watch` | Orchestrator, self-paced. Pre-merge only: PR pipeline and review threads; ends at merged or closed (a stack advances to the next MR: [watch §Stack](../../ship/watch/watch.md#stack)) |
| G Deploy | `deploy` | Orchestrator, self-paced, read-only. Post-merge: merge → default-branch pipeline → release/deploy to PROD |
| H Monitor | `monitor` | Orchestrator, self-paced, read-only, starts after `deploy` proves the change is live in PROD |

## Phases and aliases

`phases=` picks a contiguous run of the nine skills; `ticket` is optional between `align` and `plan`. Named by itself, this skill runs plan through watch (PIRVW). A change that names no shorter span runs plan through monitor, `pirvwdm` ([change-pipeline](../../../shared/change-pipeline.md)). `align` and `ticket` when that rule says so. Letter-chain skills run the skills their names spell and do not load this skill. The rows below are `phases=` tokens for this skill. `pir-args` inserts `verify` after `review` when that `phases=` run includes watch and lacks verify.

| Phases | Short | Long |
|---|---|---|
| plan → implement | `pi` | `plan-implement` |
| implement → review | `ir` | `implement-review` |
| review → verify → watch | `rw` | `review-watch` |
| plan → implement → review | `pir` | `plan-implement-review` |
| plan → implement → review → verify | `pirv` | — |
| align → plan → implement → review | `apir` | — |
| align → plan → implement → review → verify | `apirv` | — |
| verify → watch | `vw` | — |
| implement → review → verify → watch | `irw` | `implement-review-watch` |
| plan → implement → review → verify → watch | `pirw`, `pirvw` | `plan-implement-review-watch` |
| plan → implement → review → verify → watch → deploy → monitor | `pirvwdm` | — |
| align → plan → implement → review → verify → watch | `apirw`, `apirvw` | — |
| align → plan → implement → review → verify → watch → deploy → monitor | `apirvwdm` | — |
| align → ticket → plan → implement → review | `atpir` | — |
| align → ticket → plan → implement → review → verify → watch | `atpirw`, `atpirvw` | — |
| align → ticket → plan → implement → review → verify → watch → deploy → monitor | `atpirwdm`, `atpirvwdm` | — |
| ticket | `t` | — |
| verify | `verify` | `verify-change` |
| deploy | `d` | — |
| monitor | `m` | — |

`plan` alone = `write-plan` (same as `phases=plan`). Other runs via `phases=`, e.g. `phases=align,plan`, `phases=align`, `phases=deploy,monitor`.

Starting mid-chain needs that phase's input. Missing → ask once.
- align: task or document
- ticket: align topic dir with `Aligned: yes`
- implement: plan path, ticket, or checklist
- review: branch/PR (+ plan)
- verify: branch/PR (+ plan path)
- watch: PR/MR number
- deploy: merged PR/MR number (or merge commit)
- monitor: proof of PROD deploy + Monitoring plan or diff

## 0. Setup

1. Parse args: `development/chains/plan-implement-review/scripts/pir-args.sh "<args>"` → JSON `{phases, ticket, no_plan, implementer, fix_comments, max_rounds, window, cadence, max_time, forever_requested, task}`. Exit 2 (unknown phase, non-contiguous run, bad value) → ask once.
   - Every loop (watch, deploy, monitor) has an end time: [loop-limits](../../../shared/loop-limits.md). `forever_requested` true → ask the one confirmation there; else defaults.
   - `ticket` null → plain branch names, commits `<type>: <desc>`.
   - `implementer` null → tier per [pick-model](../../../shared/pick-model.md), mapped to the orchestrator's model family.
2. Vague term in task → one-line flag: what was said, what it could mean, which you assume.
3. Repo location unknown → search by distinctive text. Several clones → ask.
   - Isolated work = fresh clone under scratch workspace (`<workspace>/<topic>/<repo>`).
   - Worktrees only for parallel implement slices (implement §Parallel slices). Merged and removed before phase ends.
4. State: `development/chains/plan-implement-review/scripts/pir-state.sh init --topic <topic> --max-rounds <n>` (exit 3 = exists → `get`). Keys: [plan-implement-review](../plan-implement-review/) Configuration. Touch only via `get` / `set KEY=VALUE`. Then `set phases=<parsed phases, comma list>`; on entering any phase run `pir-state.sh start <phase>`.
5. Mark proof early: any behavior, screen, backend, or database change → `verify` phase when parsed phases include it. A range that ends at review does not add verify.

## A0. Align

Run `align`. Human first: restate the work, ask, end the turn. Do not write spec or plan until the human confirms the work and `alignment.md` says `Aligned: yes`. `Aligned: no` or blocking question → stay in A0. Pass topic dir to Plan as `align=<dir>`. Run alone (`phases=align`): report = doc paths + aligned state. Host cannot wait → stop after the first question; never continue the chain.

## A1. Ticket

Runs only when `ticket` is in the phases (alias letter `t`). Run `ticket` on the A0 topic dir. `scripts/find-ticket.sh` finds an existing ticket (arg, branch name, `Ticket:` in `alignment.md`) → skip, report it. Else draft, show, human yes, create, write `Ticket: <key or URL>` into `alignment.md`. No human this turn → print the draft, stop; never create. Plan, implement, and commits use that ticket for branch names and subjects.

## A. Plan

Run `write-plan`. `no-plan` → skip; put 5-line inline checklist (scope, steps, out of scope, screens touched) in implementer prompt. Synthesis and judgment belong to planner; orchestrator only does mechanical grep.

**Check plan before B.** Review compares code to plan, so wrong plan passes review. Before spawning implementer, compare plan with user's own words and ticket:

- Every user statement about domain (what a term means, what is stored or sent) appears in plan. Nothing contradicts it.
- Each overloaded term uses glossary meaning ([glossary-overloaded-terms](../../../shared/glossary-overloaded-terms.md)).
- Any decision changing what is stored, sent, or returned → listed under **Needs your OK**.

Mismatch, or anything under Needs your OK → stop, ask, even for local-only runs. Never settle silently in plan rationale.

## B. Implement

- Spawn **background sub-agents** if host supports it (tier and effort per [pick-model](../../../shared/pick-model.md), same every resume). Plan **Verification** rows → three roles in one wave: **atdd** (Writer=`atdd` top-of-pyramid tests), **script** (plan-folder recipes, parallel with feature), **feature** (product + unit tests). Skip a role when the plan has no rows for it. Otherwise one feature agent.
- Prompt minimum: repo path, branch, plan path or checklist, `role=feature|atdd|script`, "run `implement`", commit often, **do not push**, do not capture proof (`verify` phase owns it), repo rules. ATDD/script prompts name owned paths from the plan.
- Feature attempt: `pir-state.sh inc-round` (exit 3 = rounds spent → hand off), then `set implementer_id=… subagent_id=…`. ATDD/script: `set atdd_subagent_id=…` / `script_subagent_id=…` only; do not `inc-round`.
- Wait on them. Don't poll transcripts.

Parallel slices follow implement §Parallel slices. Orchestrator owns merging and cleanup. Evidence and regression gate run once on integrated branch.

## C–E. Review loop

1. Run `review` on branch. Count blocking findings `k`. Review does not own proof.
2. `development/chains/plan-implement-review/scripts/verdict.sh --round <r> --max <m> --blocking <k>` → `next`:
   - `gate` → `regression-gate.sh <repo> --base origin/<base>` (exit 3 = dirty tree; iterate with `--only-failed`, full gate still required before merge-ready). `pir-state.sh set regression_status=<status>`. Then `verdict.sh --phase gate --regression <status> …` and follow its `next`.
   - `done` → watch in `phases`: start it in the background first (`pir-state.sh start watch`, §F overlap). Then V when verify is in the run, else F. `phases=` is the authorization: never wait for a "go" on a phase already in the run.
   - `fix` → write `review-roundN.md`, `inc-round`, resume same implementer, back to 1.
   - `hand_off` → stop. Hand findings + `implementer_id` to user.
   - `wait` → implementer or gate not finished.

## V. Verify

Own stage, after the review loop reaches `done`. Not part of review.

When phases include `verify`: run [`verify-change`](../../build/verify-change/verify-change.md). It runs pyramid tests and plan-folder scripts already written; it does not write them. Docs, comments, renames, formatting, or any diff with no runtime behavior: light path (`kinds: []`, **no behavior change** line, no screenshots or scripts). Otherwise plan sibling folder + the [platter](../../build/verify-change/references/platter.md) on the PR. Blocking: `check-pyramid.sh`, `check-pr-body.sh`, `proof-check.sh` (with `kinds.json` when present), `check-evidence-dir.sh` when the folder exists, `evidence-check.sh` for media.

Completion: pyramid rows pass, scripts ran, the platter on the PR. The reviewer's job is looking at that and saying yes.

If only the description is thin: stay in V and fill it. Do not burn a round.
Small tweak after V passed → [verify-change](../../build/verify-change/verify-change.md) tweak rule, not a re-run.

If the product is wrong (proof shows a failure, or a runtime change with no evidence): count those as blocking `k`. Then `verdict.sh --phase verify --round <vr> --max <vm> --blocking <k>` (`vr` / `vm` = `pir-state.sh get verify_round` / `get max_verify_rounds`, default max 3):

| next | Do |
|---|---|
| `done` | push (feature branch only) → PR/MR body from this phase → F |
| `fix` | `inc-verify-round` (exit 3 → `hand_off`). Write `verify-roundN.md`. Resume the matching role: product failure → feature; missing/red top-of-pyramid tests → atdd; missing recipe → script (`PIR_VERIFY_ROUND=1` if using `run-implementer.sh` for feature). Then C–E using `verify_round` / `max_verify_rounds` for `verdict.sh`, then V again. Up to 3 extra implement → review → verify cycles. Independent of the original `max_rounds` pool |
| `hand_off` | stop. Hand findings + `implementer_id` to the user |

`pi` / `implement-only`: implement §2.6 still proves. Review-only does not insert verify.

## F. Watch

Pre-merge only: PR pipeline and review threads. Stops at merged or closed; never claims a deploy.

Behind base or conflicts: `development/chains/plan-implement-review/scripts/integrate-plan.sh origin/<base>`; always merge: run its merge `command` (merge commit, never rebase, never force-push) without asking, re-run the regression gate, then plain push the branch; real conflicts: implementer resolves the obvious (target's side for removed code, keep both for independent edits), asks on design calls. Stacked branch: merge the parent into the child. Parent squash-merged: `stack-after-squash.sh --parent-ref <parent PR head ref>` (merge, never rebase; where the default holds only the squashed parent, a per-hunk 3-way merge keeps the child's own lines and takes parent fixes made after the child merged it; re-deletes the child's deletions; fails when files beyond the child's differ from the default). Stack: `integrate-plan.sh` reads it from the forge via `stack-discover.sh` (pass `--stack b1,b2,...` only to override); plans only the bottom N (default 3); the rest come back as `deferred`, left alone (deep stacks burn tokens; the parent merges up when the lower MRs land).

Interim note first (URL, gate result, evidence summary). Then run `watch <n>` with `fix-comments` (default `simple`: auto-fix simple review comments and resolve their threads after the reply; hard ones are asked on their thread, [Hard flow](../../ship/watch/references/comment-triage.md#hard-flow)) and `max-time`. Final report held until last phase run stops or hands off.

**Overlap with V.** Order stays verify → watch, but watch may start while verify is still running: pre-merge pipeline and threads are independent of proof. Only watch tasks overlap; in a stack, MR k's watch overlaps MRs above it ([stack](#stack-of-prs)). Marking ready for review or merging still needs V done (`done` from `verdict.sh --phase verify`); `watch` itself never merges or marks ready. Verify pushes during overlap are ordinary pushes the watch tick sees. Run is not complete until both stop.

## G. Deploy

Run `deploy <n>` with `max-time` when watch reports merged (`phases` include `deploy`). Read-only: observe merge → default-branch pipeline → release/deploy to PROD.

- Ends with deployed-to-PROD proof (deploy link, or version/commit in health endpoint) handed to H.
- Failure → failing job, log tail, ask human. Never retry, rollback, or fix forward.
- Watch ended `closed` → nothing to deploy; stop.

## H. Monitor

Run `monitor` with `window=` (default `1h`, always ends) and `cadence=` (default `10m`).

- Input: plan's Monitoring plan, else one built from diff ([write-plan](../../plan/write-plan/write-plan.md) §1).
- Starts only with `deploy`'s PROD proof (deploy link or served version). Otherwise one line naming what's missing. Resume with `phases=deploy,monitor` or `phases=monitor`.
- Read-only: observe and report, never act.
- `degraded` → stop, give evidence + recommended action, ask human.
- Final report line: monitor verdict · window · signals ok/warn/fail/unknown.

## Stack of PRs

- One worker per PR owns conflicts and verify; the lead resumes it per PR, never a fresh worker per step
- Brief line: "you are the one worker for this PR; do the whole job; do not ask for a further split"
- Verify bottom-up. The moment MR k verifies, start watch on it as a separate background task, while MRs above it still verify; never wait for the whole stack
- One watch worker per verified MR, started by the lead or the MR's verify worker. Merged MR k → `deploy`, and the same watch advances to k+1 ([watch §Stack](../../ship/watch/watch.md#stack)); the watch ends at the top MR merged or closed. A single MR ends at merged
- Parent squash-merged → worker runs `stack-after-squash.sh` first ([F](#f-watch))

## Rules

- Max 3 implement rounds, enforced by `inc-round`. No automatic 4th. Verify may start up to 3 more implement → review cycles (`inc-verify-round`). Watch has own 2 fix rounds.
- Never force-push, merge the PR/MR, approve, or mark ready without being asked. Watch always merges the latest target into the branch and pushes it.
- Remote branch rewritten under you → never overwrite (see `implement` §1).
- External posts carry attribution prefix.
- Side request mid-run → answer it, then `pir-state.sh pending`; non-empty → resume the next phase that turn. Never send the final report or end on an offer while `pending` is non-empty.
- Report ≤ 8 lines per tick. Details live in PR/MR description. Last line is the state line ([density](../../../shared/density.md#replies-human-reader-slow))

## Final report

Plan path (or "no plan") · PR/MR URL · implementer id · rounds used · verify rounds used · verdict · regression status · evidence (count, uncaptured screens) · pipeline state · comments auto-fixed · resolved (n) · awaiting human (who) · fix rounds in watch · deploy state and proof (when run) · monitor verdict (when run).
