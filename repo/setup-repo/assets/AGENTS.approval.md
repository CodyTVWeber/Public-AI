### Commit and ship

Default: commit every green change, push right after, open or update the MR/PR ([commit-and-ship](../../shared/commit-and-ship.md)). No approval per commit or per push. Merge gate: [merge-policy](../../repo/ai-risk/rules/merge-policy.md) (Low auto when allowed; Medium and High owner).

`repo/guard/git-approval-guard.sh`: allows commit, push, PR create; denies force push and hook bypasses; asks on forge merge and opaque spellings outside a low-risk or no-risk repo. Always denies `--no-verify`, `core.hooksPath` overrides, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`.
