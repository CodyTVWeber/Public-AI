# plan-implement-review

Intended flow: plan, then implement, then review. The skill file is that pointer. These scripts are helpers the station skills call (`implement`, `review`, `watch`, `verify-change`). Criteria: scan every source type, map each item, prove each at review. Numbered list: [strict-requirements](../../../shared/strict-requirements.md). Round caps: `scripts/plan-implement-review_defaults.sh` ([criteria-list](../../../shared/criteria-list.md)).

## Install

Install: link this folder into your agent's skills dir ([vendor paths](../../../repo/ai-setup/README.md#vendor-paths)).

## Invoke

- `/plan-implement-review`
- `phases=` any subset or order of request, align, plan, implement, review, verify, watch, deploy, monitor
- `criteria-count=N` / `max-rounds=N`: `pir-args.sh` (defaults script; explicit `max-rounds=` wins)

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
