# Commit and ship

Default unless the user says otherwise: finished work is committed, pushed, and in review. This file owns commit/push cadence; other docs point here.

| Step | Rule |
|---|---|
| Branch start / catch-up | Merge `origin/<default>` (default: merge commit; config may set squash/rebase). Behind or conflicts anytime: same, resolve without asking, re-check, plain push |
| Commit | Every green logical change, one concern per commit. Hooks: fast quiet deterministic checks on staged files only (format, lint, secret scan). No test suites at commit |
| Push | Right after every commit to the feature branch; no batching; no asking. Default branch only via merge. Real checks ride the push: change-aware suites ([tests](tests.md#change-aware-selection), `shared/select-suites.mjs`) in CI, or the same selection locally at pre-push when the repo has no CI |
| Approval | None per commit or per feature-branch push. Gate is merge, by risk tier: Low auto when policy allows; Medium and High need the owner ([merge-policy](../repo/ai-risk/rules/merge-policy.md)) |
| MR/PR | Open or update one per branch |
| Merge PR into default | Same strategy default. Who may merge: [merge-policy](../repo/ai-risk/rules/merge-policy.md) |

## Never

- `--no-verify`, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`, `core.hooksPath` writes
- Push directly to the default branch
- Force or delete push
- Leaving finished work uncommitted "to be safe"
- Moving or renaming a tracked file by read-write-delete; use `git mv`
- Batching commits locally to delay push

## Parallel workers

- Each worker commits on its own branch ([implement §Parallel slices](../development/build/implement/implement.md)); slice workers do not push
- Lead merges slices, then pushes and ships per the table

## Enforcement

- `repo/guard/git-approval-guard.sh`: allows commit, feature-branch push, and PR create; denies force push and hook bypasses; asks on default-branch push (including bare `git push` / `HEAD` while checked out there), history rewrite, forge merge, and opaque spellings (low-risk/no-risk still allow forge merge)
- `risk: none`: `check-privacy.sh` runs strict in every hook; nothing sensitive → push
- Pre-commit = staged fast checks only; pre-push / CI = size, privacy range, and change-aware suites. A blocked hook means fix, not bypass
