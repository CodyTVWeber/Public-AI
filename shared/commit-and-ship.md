# Commit and ship

Default unless the user says otherwise: finished work is committed, pushed, and in review.

| Step | Rule |
|---|---|
| Branch start / catch-up | Merge `origin/<default>` (default: merge commit; config may set squash/rebase). Behind or conflicts anytime: same, resolve without asking, re-check, plain push |
| Commit | Every green logical change, one concern per commit |
| Push | Right after the commit; `risk: none` repo: always, no batching, no asking |
| MR/PR | Open or update one per branch |
| Merge PR into default | Same strategy default. Approval and unattended merge: [merge-policy](../repo/ai-risk/rules/merge-policy.md) |

## Never

- `--no-verify`, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`, `core.hooksPath` writes
- Push directly to the default branch
- Force or delete push
- Leaving finished work uncommitted "to be safe"
- Moving or renaming a tracked file by read-write-delete; use `git mv`

## Parallel workers

- Each worker commits on its own branch ([implement §Parallel slices](../development/build/implement/implement.md))
- Lead merges slices, then pushes and ships per the table

## Enforcement

- `repo/guard/git-approval-guard.sh`: in a low-risk or no-risk repo allows commit, push, merge; denies force push and hook bypasses; asks elsewhere
- `risk: none`: `check-privacy.sh` runs strict in every hook; nothing sensitive → push
- Pre-commit and pre-push hooks still run; a blocked hook means fix, not bypass
