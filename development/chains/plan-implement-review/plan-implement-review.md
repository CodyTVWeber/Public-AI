---
name: plan-implement-review
description: Run a capped plan → implement → review loop across one or more repos. Use when the user says "plan implement review", "plan loop", or /plan-implement-review, for non-trivial work needing a durable plan doc plus implementation, or when the user wants a stronger model to plan/review while a cheaper model implements.
argument-hint: "[ticket or task] [optional: plan-builder=, implementer=, max-rounds=, criteria-count=]"
---

# Plan → Implement → Review Loop (AI-agnostic)

Need final PR/MR watch and UI screenshot evidence → [plan-implement-review-watch](../plan-implement-review-watch/).

Capped loop: **plan → cheap/fast implementer (background agent) → review → resume implementer with fixes → system regression**. Implement attempts from `scripts/plan-implement-review_defaults.sh` (large criteria list uses the large cap: [criteria-list](../../../shared/criteria-list.md)). Approve → stop early, but **always** run the final regression gate before reporting done. Verify runs when parsed phases include it: extra implement → review cycles after the gate, same defaults script (`--verify-rounds`).

Provider-agnostic. Prefer **connected background agents** over detached shell processes.

## When to use

- "plan implement review", "plan loop", `/plan-implement-review`
- Non-trivial work needing durable plan PR **and** implementation
- Cheaper/faster model implements while stronger model plans/reviews

## "Spawn" = background agent (connected)

| Do | Don't |
|----|--------|
| Launch **background subagent** orchestrator stays connected to | Fire-and-forget `nohup` / detached CLI with no tool channel back |
| Host subagent primitive ([adapters](references/implementers.md#host-adapters)) | Assume "spawn" = only `scripts/run-implementer.sh` |
| Wait via host wait/poll or task notifications | Poll blind PID only, lose transcript |
| **Resume same agent** (same subagent id / `session_id`) for fix rounds | Cold agent every round unless resume failed |

- **Orchestrator stays in charge:** plan, review, stop conditions, user updates.
- Implementer writes code, commits, pushes on feature branch only.
- Host without subagents → `scripts/run-implementer.sh` (fallback).

## Roles

| Role | Who | Responsibility |
|------|-----|----------------|
| **Orchestrator** | Agent that loaded this skill | Drive phases, **review**, **final regression**, stop conditions, user updates |
| **Plan builder** | Default = orchestrator; override `plan-builder=...` | Write plan doc, commit, push, draft plan PR |
| **Feature implementer** | **Background agent**, `fast` tier | Product code and **unit** tests from plan, lint, **commit often**; push only when user/orchestrator says |
| **ATDD implementer** | **Background agent**, same tier | Test-first from outside the app (`system` + `api`: UI, API, contracts). Writer=`atdd`. Not product code or unit tests |
| **Script implementer** | **Background agent**, same tier | Plan-folder manual verification scripts, in parallel with feature. Writer=`script` rows |

- No `plan-builder` given → current agent is plan builder (no extra spawn).
- No `implementer` given → tier per [pick-model](../../../shared/pick-model.md). Selection: `references/implementers.md`.
- Pyramid skip line or no Writer=`atdd`/`script` rows → do not spawn that role.
- Implement phase: load `implement`. That skill spawns workers. Do not implement inline. Do not spawn workers outside it.
- `/implement` alone: same. That skill covers every role the plan names by spawning, not by writing.

### Tiers

| Role | Tier |
|---|---|
| planner, reviewer, orchestrator | `smart`, one long-lived agent |
| implementer | `fast` (`low` effort for mechanical plans: renames, docs, config, one file) |
| fixer | same tier and agent as launch |
| host without subagents | run `scripts/run-implementer.sh` |

Choice, effort, and escalation: [pick-model](../../../shared/pick-model.md). Spawn call and CLI profile per host: [references/implementers.md](references/implementers.md). Explicit `implementer=<tier or profile id>` → that only.

**Rule:** never default implementer to the orchestrator's model. Implement phase = load `implement` (spawns). Never implement inline.

## Configuration (parse from user message)

`development/chains/plan-implement-review/scripts/pir-args.sh --default plan,implement,review "<args>"` → JSON `{phases, ticket, plan_builder, no_plan, implementer, fix_comments, max_rounds, max_rounds_explicit, criteria_count, window, cadence, max_time, forever_requested, task}`. Exit 2 (unknown phase, gap in phases, bad value) → ask once. Round caps: `scripts/plan-implement-review_defaults.sh`.

| Key | Default | Notes |
|-----|---------|-------|
| `implementer` | `fast` | tier or profile id ([implementers](references/implementers.md)) |
| `plan-builder` | `self` | `self` = orchestrator; or profile id |
| `max-rounds` | `plan-implement-review_defaults.sh` | Implement attempts. `criteria-count=N` raises the cap when the list is large. Explicit `max-rounds=` wins |
| `phases=` · `plan-only` / `implement-only` / `review-only` / `verify-only` | `plan,implement,review` | Contiguous run of `align`, `ticket` (optional), `plan`, `implement`, `review`, `verify`, `watch`, `deploy`, `monitor` (+ loop keys below). Aliases (`apir`, `apirw`, `apirvw`, `apirvwdm`, `atpir`, `atpirw`, `atpirvwdm`, `pi`, `ir`, `pir`, `pirvw`, …) in [plan-implement-review-watch](../plan-implement-review-watch/) |
| `max-time=` | null → skill default | `<n>s\|m\|h\|d` or `forever`; needs `watch` or `deploy` phase. End times and `forever` twice: [loop-limits](../../../shared/loop-limits.md) |
| `window=` · `cadence=` | null → monitor defaults | `<n>s\|m\|h\|d`; `window=forever` as `max-time`; needs `monitor` phase |
| (`forever_requested`) | `false` | `true` when `max-time` or `window` is `forever`; orchestrator then asks once to confirm |

Integration strategy for taking in the base (not a `pir-args.sh` key): `merge` (default) or `rebase`; order `--strategy` flag, env `PIR_INTEGRATE`, repo `.ai/integrate`, user `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate`; read by `integrate-plan.sh`. Stack depth (bottom N planned, rest `deferred`, default 3): `--depth`, env `PIR_INTEGRATE_DEPTH`, repo `.ai/integrate-depth`, user `${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate-depth`.

State: `development/chains/plan-implement-review/scripts/pir-state.sh init --topic <topic> --max-rounds <n>` creates `/tmp/pir-<topic>/state.json` (exit 3 = exists → `get`). Read and write only via `pir-state.sh get [KEY]` · `set KEY=VALUE…` · `status`. Never hand-edit. Keys:

```json
{
  "topic": "persisted-day-locks",
  "plan_path": "docs/plans/...",
  "plan_branch": "plan/...",
  "plan_pr": "https://...",
  "feat_branch": "feat/...",
  "implement_pr": "https://...",
  "implementer_id": "fast",
  "session_id": "...",
  "subagent_id": "...",
  "atdd_implementer_id": "...",
  "atdd_session_id": "...",
  "atdd_subagent_id": "...",
  "script_implementer_id": "...",
  "script_session_id": "...",
  "script_subagent_id": "...",
  "reasoning_effort": "medium",
  "context_cap_tokens": 200000,
  "round": 1,
  "max_rounds": 3,
  "verify_round": 0,
  "max_verify_rounds": 3,
  "regression_command": "make regression",
  "regression_status": "pending",
  "phases": "implement,review,verify,watch",
  "started_phases": "implement",
  "forever_original": "no",
  "forever_confirmed": "no"
}
```

- `forever_original` / `forever_confirmed`: the two `forever` statements ([loop-limits](../../../shared/loop-limits.md)); `status` → `forever_ok`.

- `phases`: parsed run phases, set after init. `started_phases`: grown by `pir-state.sh start <phase>` on phase entry. `pir-state.sh pending` → JSON array of `phases` not yet started; non-empty means the run is unfinished.
- `subagent_id`: host background-agent id (resume with it). `session_id`: CLI/host session id.
- Write id right after launch (`pir-state.sh set subagent_id=<id>`). Prefer one durable id.

## Effort and context budget

- Implementer effort `medium`. `low` only for mechanical plans. Never auto-raised to `high` ([implementers](references/implementers.md)).
- Context cap 200k tokens per implementer agent (`context_cap_tokens` in state). Implementer checkpoints at ~150k per `implement` §Budget. Orchestrator then launches fresh agent (same profile) with plan + `handoff.md`, not resume.

## Session continuity (keep implementer context)

Background agents **finish a turn**, but context is kept when you **resume the same agent**.

1. Round 1 launch → capture `subagent_id` and/or `session_id`.
2. Later rounds → **resume same agent** with review feedback (by `subagent_id`, or `run-implementer.sh resume <session_id>`).
3. Resume **must** use same model + effort as launch; a model switch can fail ([adapters](references/implementers.md#host-adapters)).

Resume fails → re-launch with full plan path + all prior review notes (degraded; warn user). Details per profile: `references/implementers.md`.

## Tracker comments (when work came from a task)

Canonical rules: [`references/tracker-comments.md`](references/tracker-comments.md). write-plan, implement, code-review reference that file. Don't fork a second format.

- Before Phase A: read task's comments. Reuse any plan/PR they point to.
- Milestones: **Plan** (after A), **Implement rN** (after each B), **Review rN** (after each C). Finishing skill posts. Orchestrator posts only if it didn't.

Body: `development/chains/plan-implement-review/scripts/tracker-comment.sh <Plan|Implement rN|Review rN> <status> <url> [human-action]` prints it (≤ 3 lines, never posts). You post it.

No task → no comments. Comments only. Never otherwise edit tracker task.

## Phase A: Plan

Skip if `implement-only`, or plan exists and user says use it.

**Canonical:** [`write-plan`](../../plan/write-plan/write-plan.md) (also `/write-plan`). Don't fork a second plan workflow. Load and execute **write-plan**.

1. `plan-builder=self` (default): orchestrator runs write-plan fully. Orchestrator runs on the `smart` tier.
2. `plan-builder=<tier or profile id>`: spawn that as background agent with `write-plan.md` + user task. Wait for draft plan PR URL. A spawned planner uses the `smart` tier, never `fast`, and stays alive to review.
3. Success: `pir-state.sh set plan_path=… plan_branch=… plan_pr=…`. `write-plan_check-criteria.sh <plan>` → count and `max_rounds`. If `max_rounds_explicit` is false, `pir-state.sh set max_rounds=<that>`.
4. Respect project red lines: migrations immutable, no force-push through conflicts, approval before risky deploys.

### Research ownership: planner, not orchestrator

When user assigns model tiers to roles, **orchestrator must not pre-digest substantive research itself**, even before Phase A starts, if it feeds the plan.

- Orchestrator / cheap scouts may do narrow, mechanical fact-finding: grep a symbol, confirm file/endpoint exists, list call sites.
- Planner (`smart` tier) must do anything needing synthesis or judgment: reconcile contradictory findings across repos, decide whether a code path is truly dead, check whether one endpoint supersedes another, cross-repo dead-code verification.
- If orchestrator is weighing evidence, resolving a contradiction, or forming a verdict ("safe to remove" / "not superseded") instead of reporting a grep result → stop, hand that to planner.
- Why: this reasoning *is* planning. Doing it solo with the wrong tier defeats the tier assignment and yields a plan the assigned planner never vetted.

## Phase B: Implement (round N)

**Canonical:** [`implement`](../../build/implement/implement.md) (also `/implement`). Don't fork. Load and execute **implement** via implementer agents.

When the plan **Verification** table has rows, spawn **three** background agents in one wave (disjoint paths; overlap → sequence). Pyramid contract: [`pyramid`](../../build/verify-change/references/pyramid.md).

| Role | Prompt `role=` | Owns | Round pool |
| --- | --- | --- | --- |
| atdd | `atdd` | Writer=`atdd` files only (top-of-pyramid `system`/`api` tests). May stay red until feature lands | none (`atdd_subagent_id`); do not `inc-round` |
| script | `script` | Plan sibling folder (`plan-dir.sh`): `kinds.json`, `*.sh`, `evidence.md` | none (`script_subagent_id`); do not `inc-round` |
| feature | `feature` (default) | Product code + unit tests. Not top-of-pyramid tests. Not the plan-folder recipe | `inc-round` as today |

CLI fallback `run-implementer.sh` is the feature role only. ATDD and script roles are connected background agents.

Before every **feature** attempt (launch or resume): `development/chains/plan-implement-review/scripts/pir-state.sh inc-round --topic <topic>`. Exit 3 = rounds spent → hand off. Cap is `max_rounds`. `run-implementer.sh` does this itself.

### Preferred: background agent (connected)

1. Run the pre-spawn check in [pick-model](../../../shared/pick-model.md#before-every-spawn); map the tier through [adapters](references/implementers.md#host-adapters).
2. **Round 1:** spawn a background subagent with:
   - Background mode. Orchestrator stays connected. Don't block chat forever without a wait handle.
   - Model and effort of the resolved tier. If effort can't be set on spawn, pass `reasoning_effort: medium` in prompt.
   - Description: `[implementer] <topic> r1`
   - Prompt: absolute plan path, branch, implement skill path, one-PR rules, project red lines.
   - Permissions allowing code edit + git (not read-only).
3. Save returned **`subagent_id`** (`pir-state.sh set subagent_id=<id> implementer_id=<tier>`).
4. Wait via host wait tool. Don't abandon agent.
5. **Later rounds:** resume the same subagent by `subagent_id` with review feedback file contents. Same model and effort as launch.
6. On failure: surface agent output. Don't pretend green.
7. Consolidate plan-only vs implement PR per **implement** §1.

### Fallback only: detached CLI

Use `development/chains/plan-implement-review/scripts/run-implementer.sh <launch|resume> … <tier or profile id>` only if background agents unavailable. It resolves the tier, validates the CLI, counts round, stores `session_id` via `pir-state.sh`, prints JSON `{round, profile, model, session_id, exit_code, out, err}`. Exit 3 = rounds spent. Exit 1 = implementer CLI failed (see `err`).

Project rules: repo forbids worktrees → parallel slices use `--mode clone`. Otherwise isolated work = fresh clone. Worktrees only for parallel implement slices (implement §Parallel slices), merged and removed before phase ends.

### Implementer prompt (minimum)

- Absolute plan path
- Feature branch name + existing PR URL if any
- Path to sibling skill `implement/implement.md` (or "run /implement")
- **Git cadence:** **commit often** (each meaningful green step; WIP counts). **Do not push** unless user or orchestrator says so. Push is orchestrator-owned unless pre-authorized.
- "Ensure PR exists only if none; one PR with plan when possible (usually already open)"
- "No product changes outside plan; flag plan gaps instead"
- Project `AGENTS.md` / migration rules if present
- "You are the fast implementer; keep changes minimal and plan-faithful"
- `role=feature|atdd|script` (PIR sets this; standalone implement defaults to all roles the plan names)
- Commit messages in repo's numbered format: `development/chains/plan-implement-review/scripts/commit-msg.sh <branch> <item>...`
- Work from tracker task → one **Implement rN** comment per `plan-implement-review/references/tracker-comments.md`. Comments only, never edit task.

## Phase C: Review

Review does not own proof. Verify runs when parsed phases include it. Docs-only diffs use the light path (no screenshots).

1. Review **implement** branch or PR vs plan checklist + base branch.
2. Prefer project review skill. Else structured findings:
   - Severity: bug | suggestion | nit
   - File:line, description, fix suggestion
3. Count blocking findings (bug severity) `k`, including `review_check-criteria.sh <plan> <findings>` (exit 1 → each missing or unmet Id is a bug). Then `development/chains/plan-implement-review/scripts/verdict.sh --round <r> --max <m> --blocking <k>` → `{next, reason}` (`r`, `m` = `pir-state.sh get round` / `get max_rounds`; `--max` omitted reads `plan-implement-review_defaults.sh`):

| next | Do |
|---|---|
| `gate` | Phase E. **Do not** final-report done until E finishes |
| `fix` | Phase D |
| `hand_off` | Stop. Hand issues + `subagent_id` / `session_id` to user. **Skip** Phase E unless asked |
| `wait` | Implementer not finished |

Review is **read-only**. Don't apply code fixes in review. Implementer applies them.

After verdict: **Review rN** tracker comment if from a task (`references/tracker-comments.md`).

## Phase D: Feed findings to implementer

1. Write `${STATE}/review-roundN.md` with issues.
2. `inc-round`, then **resume** same background implementer.
3. Return to Phase C after implement exits.

## Plan updates mid-loop

If review finds product/plan gap:

1. Orchestrator (or plan-builder) updates plan doc. Commit + push plan PR.
2. Resume implementer: "Plan updated at `<path>`; re-read; implement deltas only."

## Phase E: System regression (final verification)

**Required after code review approves**, and after last successful implement push. Orchestrator runs it. Not optional "if time."

### Command

`development/chains/plan-implement-review/scripts/regression-gate.sh <repo-dir> --base origin/<base>` → `{status, command, source, scope, log_tail}`. Exit 3 = dirty tree → commit or stash first.

- Discovery order (also in `--help`): documented gate → explicit regression script/target → lint → typecheck → unit-test chain. Nothing found → `skipped`. Give reason in final report.
- Iterating on a failure: `regression-gate.sh <repo-dir> --only-failed` reruns only the failed groups saved by the last run (`scope: failed-groups`, `full_run_required: true`); the full gate is still required before merge-ready (`review` §4). `env_hints` on a failure means likely environmental, not code
- `pir-state.sh set regression_status=<status> regression_command=<command>`
- `failed` + `pre_existing: true` (same failures on base) → report, don't block.
- Then `verdict.sh --phase gate --regression <status> --round <r> --max <m> --blocking 0`

### When to run

| Situation | Run Phase E? |
|-----------|----------------|
| Review **approve** (any round) | **Yes**, always |
| Docs-only / plan-only (no app code) | Prefer if cheap. May skip with explicit note if zero runtime surface |
| `review-only` / `plan-only` flags, or rounds exhausted without approve | No (unless user asks) |

Run on **implement branch** tip. Never substitute unit tests alone when full regression exists. `done` → Phase V when verify is in the run, else Final report. `fix` → Phase D with log tail as fix list. `hand_off` → stop and report. Never call PIR complete or merge-ready without a pass or explicit user skip.

### Implementer prompt addition

"Write to the repo clean-code floors while editing (AGENTS.md guardrails, the repo rules dir). Analyzer, lint, and hooks fail the change on a miss. Unit/lint green required each commit. **Orchestrator** runs project regression gate after review approve. You may run it if its local dependencies are up and it speeds feedback."

## Phase V: Verify

Own stage after review and the gate, before watch. Run only when verify is in the parsed phases. Run [`verify-change`](../../build/verify-change/verify-change.md). Completion: the platter on the PR (Where, Diagram, Proof, Try it). The reviewer's job is looking at that and saying yes. Thin description → stay here and fill it. Product wrong → `verdict.sh --phase verify --round <verify_round> --max <max_verify_rounds> --blocking <k>`. `fix` → `inc-verify-round` (exit 3 = extra rounds spent → hand off), resume implementer, Phase C then E then V. Extra implement → review cycles from `plan-implement-review_defaults.sh --verify-rounds`, separate from `max_rounds`. CLI fallback: `PIR_VERIFY_ROUND=1`.

## Round budget

Attempt 1 = first code. Later rounds = fix passes. Stop on approve **+ Phase E** (+ Phase V when verify is in the run), or when `max_rounds` attempts are reviewed. No extra implement on the original pool: `inc-round` exits 3 at `round == max_rounds`. Verify may start more: `inc-verify-round` exits 3 at `verify_round == max_verify_rounds`. Caps: `plan-implement-review_defaults.sh`.

## Safety

- No force-push. No migration rewrite of applied history. No secret commits.
- Implementer pushes **feature** branches only.
- Orchestrator confirms before production deploys or `db push` to PROD, if project requires.
- Don't run implementer with broader permissions than needed.

## Final report to user

- Plan PR + implement PR
- Implementer id + **`subagent_id` / `session_id`** (manual resume)
- Rounds used
- Verdict + remaining issues
- **Regression:** command run + `passed` / `failed` / `skipped` (reason)
