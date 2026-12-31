---
name: forge
description: Git and forge helpers used by plan, implement, review, watch, and verify. Use when a step needs a fresh branch, PR lookup, stack discovery, or integrate plan.
---

# forge

Shared git and forge helpers. Steps stay independently runnable and call these scripts. Chains do not own them.

| Script | Does |
|---|---|
| `scripts/forge-ctx.sh` | Host, project, branch, base, clean/dirty, behind/ahead |
| `scripts/fresh-branch.sh` | Fetch, refuse a dirty tree, branch from the remote default |
| `scripts/pr-find.sh` | Open PR/MR for a head or topic: reuse / conflict / create |
| `scripts/diff-scope.sh` | Docs/UI/backend/DB/test-only flags from changed paths |
| `scripts/branch-behind.sh` | Behind/ahead and merge-conflict probe |
| `scripts/stack-discover.sh` | Open PR/MR stack from the forge |
| `scripts/integrate-plan.sh` | Plan merge or rebase of the base into the branch |
