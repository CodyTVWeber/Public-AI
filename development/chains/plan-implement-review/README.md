# plan-implement-review

AI-agnostic **plan → implement → review** stretch of the flywheel (round caps: `scripts/plan-implement-review_defaults.sh`).

Works from any agent that can:

1. Write/edit plan markdown and ensure a PR exists (create only if none for that branch)
2. **Spawn a cheap/fast implementer as a background agent** the orchestrator stays connected to
3. Review the implement branch/PR
4. **Resume the same implementer agent** with review feedback (context preserved)
5. After approve: **system regression** (`npm run test:system:regression` or project PIR gate) before reporting done

When the work came from a **tracker task**, post one short progress comment per plan / implement-round / review milestone. Canonical format: [references/tracker-comments.md](references/tracker-comments.md). Sibling [write-plan](../../plan/write-plan/), [implement](../../build/implement/), and [code-review](../../review/code-review/) reference that file.

## “Spawn” means connected background agent

Not a detached `nohup` process. Prefer the host's background-subagent primitive ([host adapters](references/implementers.md#host-adapters)). `scripts/run-implementer.sh` is the fallback for hosts without subagents.

Always keep **`subagent_id` and/or `session_id`** in `/tmp/pir-<topic>/state.json`.

## Roles

| Role | Default | Purpose |
|------|---------|---------|
| **Orchestrator** | The AI that invoked the skill (stronger / high effort) | Runs the loop, reviews, feeds findings |
| **Plan builder** | Same as orchestrator unless overridden | Sibling [write-plan](../../plan/write-plan/) |
| **Implementer** | **Cheap/fast background agent** | Codes from plan; commits + pushes |

### Tiers

| Role | Tier |
|---|---|
| Orchestrator, planner, reviewer | `smart`, one long-lived agent |
| Implementer, fixer | `fast` (`low` effort for mechanical plans) |

Choice and effort: [pick-model](../../../shared/pick-model.md). Tier to model id: [model-ids](../../../shared/model-ids.md). Spawn call and CLI profile: [references/implementers.md](references/implementers.md).

## Install

Install: link this folder into your agent's skills dir ([vendor paths](../../../repo/ai-setup/README.md#vendor-paths)).

## Invoke

- `/plan-implement-review`
- “Write a plan, implement with a background cheap agent, review up to the round cap”
- “Plan loop with implementer fast-low”

Optional args:

- `implementer=fast|fast-low|standard|smart|<profile id>`
- `plan-builder=self|…`
- `max-rounds=N` (default and large-list cap: `scripts/plan-implement-review_defaults.sh`)
- `plan-only` / `implement-only` / `review-only`

## Files

| Path | Purpose |
|------|---------|
| `plan-implement-review.md` | Agent instructions (`SKILL.md` symlink) |
| `references/implementers.md` | Tiers, host adapters, script profiles, selection, resume |
| `references/implementer-profiles.psv` | Script profile data: CLI templates, model, effort per profile id and tier |
| `references/tracker-comments.md` | Shared tracker progress-comment format (Plan / Implement rN / Review rN) |
| `scripts/plan-implement-review_defaults.sh` | Round caps and large-criteria threshold (only source) |
| `scripts/run-implementer.sh` | CLI **fallback** launch/resume (tier or profile id) |
| `scripts/lib-profiles.sh` | Profile and CLI-template resolution for `run-implementer.sh` |
| `scripts/lib-forge.sh` | Shared helpers sourced by the forge scripts below |
| `scripts/forge-ctx.sh` | Host (GitLab/GitHub), project, branch, base, clean/dirty, behind/ahead as JSON |
| `scripts/fresh-branch.sh` | Fetch, refuse a dirty tree, `checkout -b` from the remote default |
| `scripts/pr-find.sh` | Open PR/MR for a head or topic: `reuse` / `conflict` / `create` (never creates) |
| `scripts/diff-scope.sh` | Docs/UI/backend/DB/test-only flags from changed paths |
| `scripts/mr-state.sh` | PR/MR state, pipeline, human threads, behind count, `next` action |
| `scripts/mr-watch.sh` | One watch tick: snapshot of everything on the PR/MR, diff vs the last tick, `actions` (`fix_ci`, `triage_comments`, `integrate`, `replan`, `report_only`) and `next_wait_s` (adaptive sleep, draft-aware; flags `--min`, `--max-running`, `--max-idle`, `--step`, and `--draft-*`); `resolve`/`reopen <n> <thread-id> [sha]` set a thread state |
| `scripts/watch-loop.sh` | The whole watch as one process: `mr-watch.sh` per PR/MR (`<n>` or `--stack-from <branch>`), sleeps the smallest `next_wait_s`, one JSON event line per change, never exits on a change; ends on all done, `--max-time`, `--once`, or error (non-zero) |
| `scripts/triage-comments.sh` | Tags unresolved human threads `simple` (auto-fix) or `hard` (report); unsure is hard; a `?` with a stated fix is simple; `followup` flags Public AI asks |
| `scripts/ci-failure-tail.sh` | Trimmed log tail of a failed CI job |
| `scripts/branch-behind.sh` | Behind/ahead and merge-conflict probe without touching the working tree |
| `scripts/stack-discover.sh` | Rebuilds the open PR/MR stack from the forge by following target-to-source branch links; bottom-up JSON `{target, stack, forks}`; `integrate-plan.sh` uses it when `--stack` is omitted ([source-of-truth](../../../shared/source-of-truth.md)) |
| `scripts/integrate-plan.sh` | Plans merge or rebase of the base into the branch (flag, env, repo file, user file, default merge); `--stack` plans only the bottom N (default 3) and lists the rest as `deferred`; never runs it |
| `scripts/stack-after-squash.sh --parent-ref REF` | Child of a squash-merged parent: merges the default branch in (never rebases), 3-way merges a conflicted file when the default's version equals the parent head's (base = last parent commit in the child; child-only lines stay, later parent fixes come from the default), stops on overlaps and any other conflict, re-deletes files the child deleted, checks only child files differ from the default; JSON `{mode, redeleted, files, extra, conflicts}` |
| `scripts/tests/*.test.sh` | Plain-bash tests (temp repos, stubbed `glab`/`gh`); each script also has `--help` |

These scripts are read-only or local-git-only: they never push, merge, create PRs/MRs, or post comments. Exit codes: 0 ok, 1 check failed, 2 usage, 3 precondition.
