---
name: implement
description: Spawn workers to implement from a plan, request, or fix list. Does not write product code. Use for "implement the plan", "build this", /implement, or when a chain names implement.
argument-hint: "[plan path or request]"
min-tier: {orchestrator: standard, feature: fast, script: fast, before: fast, atdd: standard}
---

# Implement

Spawn workers. Do not write the product.

Runs alone from a plan, request, or fix list. A chain may place it in any order. This skill does not plan or review. Contract price `fixed_bill_usd` is assembled before `request` ([outcome-billing](../../../engineering/outcome-billing/README.md)). This stage does not estimate it or assemble it. Contract price `fixed_bill_usd` is assembled before `request` ([outcome-billing](../../../engineering/outcome-billing/README.md)). This stage does not estimate it or assemble it.

Lead hands off here ([delegate-work](../../../shared/delegate-work.md)). Workers edit, test, commit, push, **ensure PR exists** (create only if none).

- AI-agnostic: any agent that edits files and runs `git`, `gh` or `glab`.
- Helpers: `development/chains/plan-implement-review/scripts/` (repo-root-relative). Each has `--help`.

## Who

| You are | Do |
|---|---|
| Orchestrator (`/implement`, PIR implement phase, prompt has no `role=`) | Spawn. Brief. Resume. Merge slices. Report. No product edits |
| Worker (prompt has `role=feature`, `atdd`, or `script`) | Skip Spawn. Run §0 onward |
| Worker (`role=before`) | Capture only, per Spawn step 5. No product edits, no commits |

## Spawn

Default: one worker per role the plan names (`feature`; plus `atdd` / `script` when those rows exist). This skill spawns the implementer and the fixer, not the planner or the reviewer. Tier and effort: [pick-model](../../../shared/pick-model.md); host slugs: [adapters](../../chains/plan-implement-review/references/implementers.md#host-adapters).

1. Resolve inputs (§0) enough to brief: plan path, branch, roles
2. Run the pre-spawn check in [pick-model](../../../shared/pick-model.md#before-every-spawn). Spawn a background agent per role with that tier and effort set explicitly. Prompt: this file, `role=…`, plan path, branch, owned paths, `/tmp/pir-<topic>/bin/run-env.sh` (see [Env](#env)), and the line "follow shared/avoid-approval-commands.md: no `xargs`, `tar`, `curl`, `kill`, `env`, or a script, function, or variable named `snap`; no bulk deletes". Pre-authorize feature-branch git when the parent run allows. A fold or "add findings" slice adds the four lines of [edit-reduce-add](../../../shared/edit-reduce-add.md#fold-findings) and a `growth-check.sh` snapshot path
3. Wait. Resume the same worker for fix rounds, same model as launch. Never fill the gap yourself
   - Heartbeat: the brief names `/tmp/pir-<topic>/progress/<role>.log`; the worker appends `<UTC> <slice> <state>` per commit and per check. Lead reads its tail; never polls transcripts or git
4. Slices come from the plan's **Slices** ([write-plan §1c](../../plan/write-plan/write-plan.md#1c-slices)). Run them in `Depends on` order, one commit- or MR-sized unit each; disjoint independent ones may run parallel (§Parallel slices). You merge; workers do not
5. **Before worker.** After git start, once the plan's kinds and observables are known, spawn one more parallel background worker, `role=before` (`fast` tier unless captures need judgment). It needs only the base commit, so it runs beside the feature worker. Skip when `kinds` is empty or the diff has no runtime behavior. It:
   - records `base_sha` (`git merge-base origin/<default> HEAD`) and clones it into `/tmp/pir-<topic>/before/`; builds; starts on its own port
   - captures the plan's observables (screens, videos, curl or log output) into `/tmp/pir-<topic>/evidence/before/`
   - writes `before.json` `{base_sha, captured_at, files[]}` there; stops its servers
6. Stack of PRs: one worker per PR for conflicts and verify; watch starts per MR once it verifies. Brief: "you are the one worker for this PR; do the whole job; do not ask for a further split". Resume that same worker for the PR.

Host cannot spawn → `development/chains/plan-implement-review/scripts/run-implementer.sh`. Still not inline.
This run is the only agent (cloud, no spawn API, and that script cannot start a worker) → this agent is the worker: skip Spawn, run §0 onward covering every named role.

Tiny lead writes stay in [delegate-work](../../../shared/delegate-work.md). They are not this skill.

## When to use

- "implement the plan", "build this", `/implement`
- A chain that names implement runs this skill. A fix round resumes the same worker
- After `/write-plan` / `/plan`, when code is next

Not for: investigation with no code change; plan-only docs (`/write-plan`).

## 0. Inputs (resolve first)

| Input | Resolve |
|---|---|
| Plan path | User path, open PR plan file, or `docs/plans/YYYY/MM/*` matching topic |
| Bug writeup | Plan **Bug** link, else align `bug.md`, else intake issue. `development/intake/scripts/check-bug-writeup.sh --ready`. Open every Evidence ref before a product edit. Missing → stop |
| Asana / ticket | Fetch notes; map to plan or Concrete steps. Not yet in progress → move it before the first product edit ([write-plan](../../plan/write-plan/write-plan.md#pull-first-kanban) step 3) |
| Feature branch | See §1. Open plan/topic PR → **reuse its head branch**, don't rename. Fresh branch, no open plan PR → plan header `**Branch:**` as-is, or `fix/<topic>` / `feat/<topic>`. Never invent a parallel `fix/` branch that orphans a plan PR |
| Base | Always `origin/main` (or project default base) |

- Plan missing or steps ambiguous → **stop**, ask. Never invent scope.
- Tracker task → read its comments **before starting**; reuse plan/PR they point to. Format: [`tracker-comments.md`](../../chains/plan-implement-review/references/tracker-comments.md).

## 1. Git start (non-negotiable)

1. `development/chains/plan-implement-review/scripts/forge-ctx.sh` → `clean`, `branch`.
   - Not clean → **stop, ask** how to handle WIP before any checkout/pull.
   - Never stash, discard, or mix WIP into implement branch without approval.
2. `development/chains/plan-implement-review/scripts/pr-find.sh <planned-branch> <topic-token>` (planned branch per §0; token = kebab topic slug or task id). Verify returned title/URL before checkout. Act on `action`:
   - `reuse` → check out `head_pr.branch`, pull, implement there (add commits). No second PR.
   - `conflict` (exit 1) → same-topic PR on another head, e.g. plan-only.
     - **Preferred:** check out `topic_prs[0].branch`, implement there (plan + code, one PR).
     - Alt: branch from default, include plan commit, close plan-only PR as consolidated.
     - Never leave plan-only + fix both open.
   - `create` → `development/chains/plan-implement-review/scripts/fresh-branch.sh <feat-branch>` (fetches, branches from `origin/<default>`; exit 3 → stop).
3. Never implement on top of unrelated feature branch.

## 2. Implement

**Role** (PIR prompt `role=`; default `feature` when unset). Standalone `/implement` covers every role the plan names.

| `role` | Writes | Does not write |
| --- | --- | --- |
| `atdd` | Writer=`atdd` ATDD from outside the app (`system` + `api`: UI, API, contracts) | Product code, unit tests, plan-folder scripts |
| `script` | Plan sibling folder: `kinds.json`, `*.sh`, `evidence.md`; `try-it.sh` when Verification names a Try it script (one per dated plan, committed in its sibling folder as proof the plan was implemented; a later MR gets its own plan and script): copy [`assets/try-it.sh`](../verify-change/assets/try-it.sh), write one-off checks of this MR only (each hits what the diff adds or changes and prints the full request and response; lasting behavior is an `atdd` row, so a check a deployed system or API test should own goes to the atdd implementer, not here; never unit runners or a whole suite) inside the full lifecycle (clone, build, run, readiness wait; self-clean when fully automatable, else leave the app up, open the test page, print MANUAL STEPS with `--check` and `--stop`), see [platter](../verify-change/references/platter.md) | Product code, tests |
| `feature` | Product code and **unit** tests | Top-of-pyramid tests and plan-folder scripts when those roles exist |

Pyramid rows are observables, not internals ([pyramid](../verify-change/references/pyramid.md)). They should not change when implementation does. ATDD role may leave tests red until feature lands.

1. Follow plan **Slices** in order, each slice's **Concrete steps** in order. Stay inside **Out of scope**.
   - Bug: read the writeup and every Evidence ref first ([bug-repro](../../../shared/bug-repro.md)). Do not patch first.
   - UI work and the plan has no **Design** section → run [ui-design](../../plan/ui-design/ui-design.md) `quick` first; write its output into the plan and commit it before code.
   - UI frame = pixel authority only if plan's Design source of truth marks it `exact`.
   - `partial` → follow agreed parts, ask on rest. `reference` → inspiration only ([figma-fidelity](../../shared/ui/references/figma-fidelity.md)).
   - A screen loads [ui](../../shared/ui/ui.md): [ui-interaction](../../shared/ui-interaction/ui-interaction.md), then [ui-craft](../../shared/ui-craft/ui-craft.md) and the [cheat sheet](../../shared/ui/references/interface-cheatsheet.md), on top of that fidelity.
2. Grep/read before editing. Match project `AGENTS.md` / red lines (migrations immutable, no remote DB without approval, etc.).
   - Write to the repo's clean-code and other floors while editing (AGENTS.md guardrails, the repo rules dir). Analyzer, lint, docs lint, and git hooks fail the change on a miss. Fix the code; never disable the check.
   - Behavior change: load `tdd` when that skill is installed. Seams come from the plan. Start from the request `## Testing Strategy` (ATDD rows and the unit loop). Unit leaves stay general until a seam exists: no file or function the request did not name. Skill absent → tests cover the public boundary the plan names, failing test first. Numbered sidecar: tests for every id before product code ([strict-requirements](../../../shared/strict-requirements.md)). Shape, coverage, and cost: [tests](../../../shared/tests.md). A unit test does not boot the application.
3. Run project checks until green, e.g. `npm run lint && npm run test` (or equivalent). Never disable tests/lint.
   - Before adding scope to a slice, run `check-mr-size.sh`; add only what fits under the hard limit, else move it to the next slice or report it. Never build, measure, then reset ([small-mrs](../../../shared/small-mrs.md#how-to-keep-it-small))
4. **Commits: approval + format**
   - `AGENTS.md` / `docs/rules/git-workflow.md` require approval → **propose message + diff, wait for explicit yes** before `git commit`. Skip only if user/PIR session pre-authorized implementer git writes for this run.
   - Format when `docs/rules/git-workflow.md` exists: `<branch-name>: 1. <change> 2. …` (numbered). Otherwise complete-sentence messages.
   - Commit **often**: one per significant green step. **Only** implement-related files (plus plan file if consolidating onto this branch).
5. **Push: less often, often never mid-PIR.**
   - Batch checkpoints locally. Don't push after every commit.
   - Push only when user/orchestrator asks, or at clear end milestone if pre-authorized.
   - Before pushing a fix round: `development/chains/plan-implement-review/scripts/integrate-plan.sh origin/<base>` (strategy order: `--strategy`, `PIR_INTEGRATE`, `.ai/integrate`, user `public-ai/integrate`, default merge). Merge strategy: run its `command`; rebase: ask first. Stacked branch: merge the parent into the child. Stack: `integrate-plan.sh` reads it from the forge via `stack-discover.sh` (pass `--stack b1,b2,...` only to override); plans only the bottom N (default 3); the rest come back as `deferred`, left alone (deep stacks burn tokens; the parent merges up when the lower MRs land)
   - Stack fix round: gather every finding first, fix bottom-up, merge each parent into its child once after all fixes land on the parent. A late fix to a lower branch re-merges every child and re-conflicts shared files
   - Merge-up conflict in generated output (API clients, schemas, lockfiles; `@generated` or `@ts-nocheck` header, or the repo's generator output dir): never hand-merge or pick a side as final. Take either side, rerun the repo's generator, then its sync check (CI usually names it, e.g. `verify-api-sync`); commit only when that passes. Do this on every branch the merge passes through, bottom-up
   - Pre-push checks at each tip = the commands of the CI jobs that gate the MR (read the pipeline config; lint and format included), never a hand-picked list. Do a clean build (no stale output after a branch switch) before any codegen or sync check, or it compares against stale output. Include the app's production build or typecheck: unit tests never link the whole app, so renamed or duplicate exports pass lint and tests and fail CI. A generator that suffixes names (`name1`) signals duplicate ids in the source; fix the ids there, never accept the suffix
   - Push still running after ~2 min (loaded machine): `git ls-remote origin <branch>` equals `git rev-parse HEAD` → pushed; report done, never re-push or wait on the client. Else keep waiting
   - Local commits serve recovery. "Implemented" needs no remote update until push requested.
6. **Prove it for reviewer.** If this PIR run's phases include `verify`, skip capture and skip writing the plan-folder recipe; atdd/script implementers and the verify phase own that. Otherwise follow [`verify-change`](../verify-change/verify-change.md).
   - No runtime behavior (docs, comments, rename, formatting): **no behavior change** line; no screenshots or scripts.
   - Screen look → before/after images. Behavior (click, type, motion, sequence) → short video. Backend → curl or http block (+ HTTP file when the call sends a body or headers), response, trace or log. Database → read-only query + result. Edge function → plan-folder script prints HTTP status, body fragment, and `pass` or `fail`. Runtime change → [platter](../verify-change/references/platter.md) (Where, Diagram, Proof, Try it as a clone-and-run block for `try-it.sh`; images and/or video for UI).
   - Before = the `before` worker's `/tmp/pir-<topic>/evidence/before/` (Spawn step 5); [`before-fresh.sh`](../verify-change/scripts/before-fresh.sh) says reuse or recapture, and recapture is a fresh base clone, never the feature branch. After = branch tip.
   - Captures → `/tmp/pir-<topic>/evidence/`, never in repo. Open every file: blank, error, or identical before/after frames = failed capture.
   - Attach on PR/MR with `development/build/verify-change/scripts/verify-change_upload-evidence.mjs`; paste `![alt](url)` so media renders inline ([inline-media](../verify-change/references/inline-media.md)). Comments carry prefix `🤖 _Posted by <AI assistant> (AI) on behalf of @<user>_`. Orchestrator posts unless run pre-authorized the implementer.
   - App can't run here → say so in PR, still leave Try it. Never skip silently.
   - Don't merge unless repo merge policy (`ai-risk`) lets an agent merge this tier.
   - Fill PR body Risk and Review guide sections.
7. **Remote rewritten under you.** `git push` rejected or `git fetch` shows `forced update` → never force-push:
   1. Backup branch.
   2. `git reset --hard origin/<branch>`.
   3. Cherry-pick your commits.
   4. Recheck, push as fast-forward.

## Env

- Lead or the first worker to hit an env failure (tool version, `JAVA_HOME`, region, shell quirk) writes `/tmp/pir-<topic>/bin/run-env.sh`: exports the fixes, then `exec "$@"`. Every worker and gate runs commands as `run-env.sh <cmd>`; never `. file` or `source` inline (prompts, [avoid-approval-commands](../../../shared/avoid-approval-commands.md))
- Repo-specific prerequisites (toolchain manager, env vars, shell) belong in the repo's `CLAUDE.md` or `AGENTS.md`; report the exact line when missing
- First local run of an app (preflight, before the first start):
  - Delete stale gitignored build output (`mvn clean` / `rm -rf` the target dir): classes from code a branch removed cause `NoClassDefFoundError`
  - Grep config for `${VAR}` with no default; export a dummy for each in `run-env.sh`; never commit them
  - Read the README for credentialed prerequisites (cloud session, artifact-repo token, database); mint or stub them first
  - DB-backed service with dialect-specific native SQL (T-SQL, PL/SQL): use the real engine in a container, not H2
  - Before inventing a schema, find the real DDL: grep every sibling repo, migrations, and docs for `CREATE TABLE`; check a running local engine for existing databases; else ask the owner for a non-prod schema-only dump. Never dump TEST or PROD data
  - No DDL exists: derive the whole schema in one pass before the first boot (entities, every native query's tables and columns, seed files), then boot; never grow it one failed boot at a time. Say in the README that the schema is synthetic
  - Name each helper script for its job with a full word (`snapshot-*.sh`, never `snap-*`); a bulk delete is a prompt: delete named paths or let the script own a scratch dir
  - Keep the working launcher at `/tmp/pir-<topic>/bin/`; propose it to the repo as a script plus README section, never edit the work repo from the run

## Budget

| Limit | Rule |
|---|---|
| Effort | `medium` default. `low` for mechanical plan (renames, docs, config, one file, no logic change). Never raise yourself. Two failed rounds → orchestrator |
| Wall clock | Box by tier, never a stop: [Time box](../../../shared/delegate-work.md#time-box). Iterate on the test files the change touches, run directly; before the report run the checks for the diff kind once (Checks per follow-up row), the full suite only for product code. Public-AI repo: `repo/run-all.sh --changed <base>`, never the bare full run for docs, catalog, or rule diffs. Stack: full suite once on the top branch; each lower branch and each merge-up runs only the tests its own or conflict-resolved files touch (CI and the top-branch run cover the rest). A repo coverage gate (JaCoCo) is per branch: when a test moves to another branch, re-run the gate on the branch that lost it before the report, in a clean clone state (`mvn clean`) Box hit → log the overrun, keep going |
| Checks per follow-up | Scale to the diff kind; CI owns the full run, never re-run the full suite or `clean install` per follow-up. Docs only: docs lint. Test deletion: test-compile plus touched classes. Merge-up without code conflicts: compile plus tests its files touch. Product code: touched tests; full suite once before the report |
| Context | 200k tokens per agent. Read only plan, files its steps name, test output tails. No whole-repo reads or full logs |
| Checkpoint | ~150k used, or rest of plan won't fit in 50k: commit green work, write `handoff.md` beside plan (done steps, next step, files touched, open problems), end turn |
| Next agent | Orchestrator starts fresh agent with plan + `handoff.md`. Never resume this one |
| Slices | Units come from the plan's Slices; each has own budget. Over one agent's budget and plan has no Slices → back to `write-plan`; never cut them here |

## Project AI (lead agent)

One background agent per repo: plans its slice, loads this skill to spawn. Orchestrator only aligns, reviews, gates.

| Use when | Skip when |
|---|---|
| Multi-repo → one project AI per repo | One repo, ≤ 3 plan steps |
| ≥ 3 parallel slices | Mechanical plan (low effort) |
| Plan + code won't fit one 200k budget | Orchestrator context has room |

- Project AI: `medium` effort. Runs `write-plan` for its repo (slices cut there), spawns implementers, merges, reports `{repo, branch, slices, status}`.
- Implementers report to their project AI, never orchestrator.
- Cross-repo contract (API, schema, event): orchestrator decides first. Project AIs never change it.

## Parallel slices (worktrees)

- Default: one implementer, one checkout.
- Isolated work (before-build, scratch runs) → fresh clone.
- Worktrees: allowed for any effort on one branch that splits into cleanly mergeable slices across worker agents (plan, fix list, port, sweep), not only PIR runs.

**When.** Work splits into ≥ 2 slices with disjoint owned paths, each earning its own agent, merging back without conflicts by construction. Else one implementer. Cap `max-slices` = 4 (override: `--max-slices`, `PIR_MAX_SLICES`).

| Situation | Do |
|---|---|
| Disjoint paths, same repo, base committed | Worktree per slice (below) |
| Disjoint paths, uncommitted base | Commit the base first (local commit, push later); never fork an uncommitted tree |
| Different repos | No worktree; one worker per repo |
| Paths overlap or slice B needs A's output | One worker, or sequence A → B |
| Shared tree without worktrees (emergency) | Only one worker stages/commits; others edit owned paths only |

- Judgment: plan's Slices table names slices + owned paths. Orchestrator only maps rows to `SLICES.json` (`{name, paths[]}` each); `TBD` paths → grep the concept. Can't map disjointly → sequence.
- Mechanical: `development/build/implement/scripts/slices-check.sh SLICES.json` fails on bad names, count over cap, or overlapping path globs. Fix split, then continue.

**How.** Root = `${TMPDIR:-/tmp}/pir-<topic>/wt`, outside repo.
- Clone mode root: `${XDG_CACHE_HOME:-$HOME/.cache}/pir-<topic>/wt` (TMPDIR purge can't reach it).

1. Feature branch exists, tree clean (§1); uncommitted work → commit it as the base first.
2. `development/build/implement/scripts/worktree-split.sh --base <feat> --topic <topic> --slices a,b,c` → branch `<feat>--<slice>` + checkout `<root>/<slice>` per slice, from feature tip. (`--`, not `/`: git can't hold `feat/x` and `feat/x/a` together.)
3. One subagent per checkout, prompt below. Subagents:
   - Edit only owned paths. Commit often on slice branch (§2.4 approval applies; PIR run pre-authorizes).
   - Never push, never leave checkout, never edit shared state (`state.json`, plan file).
   - Run slice lint/tests inside checkout.
4. When all report, orchestrator alone runs `development/build/implement/scripts/worktree-merge.sh --into <feat> --topic <topic> --slices <ordered csv>` (`git merge --no-ff`; merge, never rebase). Order from plan or dependency. Script creates merge commits → needs same explicit approval as a commit in repos that gate commits. Git approval guard doesn't see git run inside scripts.
5. Conflict (exit 1, `conflict.files`) stops run. Report files, resolve by judgment, commit merge, merge `pending` slices.
6. Full regression gate + UI/proof evidence (§2.6) run **once**, on integrated feature branch.
7. Push and PR only from feature branch (§3).

**Cleanup is mandatory**: success, abort, failure alike, before phase reports done.
- `development/build/implement/scripts/worktree-clean.sh --topic <topic>` removes checkouts, deletes merged slice branches, prunes, checks count.
  - Acts only on slices in `manifest.json` or registered under root in `git worktree list` (clone mode: clones whose origin is this repo). Anything else → `skipped[]`, left alone.
  - Failed `git status` counts as dirty.
- Result: `git worktree list` shows main checkout only. Report states it (`worktrees_left: 0`).
- Unmerged slice commits, uncommitted changes, or skipped slices block cleanup (`kept[]`/`skipped[]`, exit 1). List them to human. `--force` discards them; use only on human decision.

**Fallback `--mode clone`.** Use when repo agent instructions (`AGENTS.md` and any entry file it redirects from) forbid worktrees (search them for a worktree ban) or `git worktree` fails.
- One local clone per slice at `<root>/<slice>`.
- `worktree-merge.sh --mode clone` first fetches each slice branch (forced, so reruns after amend/reset work) into `refs/pir/<topic>/<slice>`.
- Cleanup: `worktree-clean.sh --mode clone`. Everything else identical.

**Slice subagent prompt (minimum).**

```text
Repo: <main checkout path>      Checkout: <root>/<slice>      Branch: <feat>--<slice>
Owned paths: <globs>            Plan section: <path#heading>
Work only in your checkout and only in owned paths. Commit often on your branch.
Do not push. Do not leave your checkout. Do not edit state files or the plan.
Report: changed files, slice test/lint result, anything outside your paths you needed.
```

## 3. PR: check before create (never open a second PR)

Re-run `development/chains/plan-implement-review/scripts/pr-find.sh "$(git branch --show-current)" <topic-token>` (state may have changed since §1). Act on `action`:

- `reuse` → push there. Refresh body via `development/build/verify-change/scripts/post-description.sh` (never bare `glab mr update --description` / `gh pr edit --body`); title via `gh pr edit --title` / `glab mr update --title`. Refresh when plan-only became code.
- `conflict` (exit 1) → wrong head for same topic. Implement on that head. Do NOT create.
- `create` → if `AGENTS.md` / git-workflow require approval, propose title/body and wait. Then `gh pr create --base <default>` / `glab mr create`.

Rules:
- One PR per head branch, per task/topic/plan file. Prefer **one PR** with plan doc + implementation.
- Body: [`verify-change` template](../verify-change/assets/pr-body.md), plus plan link or path (no-commit rule: local path to workers only, never in the body; [write-plan §2](../../plan/write-plan/write-plan.md#2-commit-push-pr)).

## 4. Done criteria

- [ ] Plan steps implemented (or explicit gaps listed); role=`atdd`/`script` only their rows
- [ ] Bug: writeup Evidence read; product edits only after that
- [ ] Lint/tests green (feature). Top-of-pyramid tests may stay red on the atdd slice until feature merges
- [ ] Slices used: all merged, `worktree-clean.sh` ran, `git worktree list` = main checkout only (stated in report)
- [ ] Pushed (after approval when required)
- [ ] **Exactly one** open PR for this work; URL reported
- [ ] PR/MR description has Build, Proof, Try it from `verify-change` for the kinds this change needs (or a **no behavior change** line when it has none)
- [ ] **Tracker comment** if from a task: one **Implement rN** milestone after the round (PR link + human action if any). Format: [`tracker-comments.md`](../../chains/plan-implement-review/references/tracker-comments.md). Comments only, never otherwise edit the task

## Integration with plan-implement-review

PIR implement phase: orchestrator loads this skill (Spawn). Do not spawn workers outside it.

As **worker** (prompt has `role=`):

1. Skip Spawn. Read plan path + branch from `/tmp/pir-<topic>/state.json` or orchestrator prompt.
2. Run §0 onward: git start → implement → ensure PR → tracker comment if from a task.
3. **PIR pre-authorization:** parent run typically authorizes feature-branch commit/push/PR for this session. Never force-push, touch remote DB, or open second PR for same topic.
4. Write/update `state.json`: `feat_branch`, `implement_pr`, `session_id` if applicable.
5. Don't start a plan PR. Attach to existing plan branch/PR.

## Anti-patterns

- Orchestrator editing product files while this skill is loaded
- Worker spawning another worker
- Implementing without reading plan, or inventing extra scope
- Patching a bug without opening every Evidence ref
- Branching from dirty feature branch instead of `origin/main` or existing ticket PR branch
- Stashing/discarding WIP without asking
- Creating `fix/<topic>` when open `plan/<topic>` PR exists for same work
- `gh pr create` when a PR already exists for this branch or same Asana topic
- Plan-only PR **and** separate implement PR both left open for same work
- Silent commit/push/PR when project rules require approval and no session pre-auth
- Disabling tests/lint to get green
- Weakening, skipping, or deleting a requirement test to get green
- Worktrees outside parallel slices, inside repo dir, or left behind after phase; slices with overlapping owned paths; slice agents that push or merge
- Force-push / remote DB / migration edits against project red lines without explicit approval
- Skipping tracker comments when work came from a task, posting per command, or editing task beyond a comment
