### Commit and ship

Default: commit every green change, push every commit to the feature branch, open or update the MR/PR ([commit-and-ship](../../shared/commit-and-ship.md)). Default branch only via merge. No approval per commit or per feature-branch push. Merge gate: [merge-policy](../../repo/ai-risk/rules/merge-policy.md) (Low auto when allowed; Medium and High owner).

`repo/guard/git-approval-guard.sh`: allows commit, feature-branch push, PR create; denies force push and hook bypasses; asks on default-branch push (including bare `git push` / `HEAD` while checked out there), history rewrite, forge merge, and opaque spellings (low-risk/no-risk still allow forge merge). Always denies `--no-verify`, `core.hooksPath` overrides, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`.
