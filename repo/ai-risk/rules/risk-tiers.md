# Risk tiers

Risk follows the shape of the change. Who may merge each tier: `merge-policy.md`. Other files point here for the tier only.

A PR takes the **highest** tier it touches.

`scripts/classify-tier.sh` answers two questions, prints the highest, names who approves, and prints a reason per file. Unknown shape falls back to the path tier. A protected path never lowers. Raise a tier when the diff warrants it. A manifest hit that only bumps a dependency already in the manifest is low. Adding or removing one stays high.

## Two questions

1. Protected path? High, always. The list is `protectedPathGlobs` in `.ai/stack-paths.json` (pack defaults in `shared/stack-paths.mjs`). Surfaces: CI and workflow files, git hooks, files governing agents (rules, agent config, merge policy, code owners), auth and access control, secret storage. Shrink the list in that config.
2. Otherwise rate the diff shape.

| Tier | Shape |
| --- | --- |
| Low | Additive or inert. Additive table. Nullable column with no default backfill. Function or endpoint with no callers. Code behind an off flag. Flag flip with instant revert. Removal of a path nothing uses |
| Medium | Changes behavior existing callers rely on and cannot be split |
| High | Destructive or tightening: drop, rename, NOT NULL, stricter constraint, data rewrite |

A low migration also needs one migration in the PR and a rollback or down step.

Path fallback still marks tests, docs, and copy low; application code medium; manifests, data-store scripts, scheduled jobs, and production config high.

Medium and high concerns: data loss, other irreversible actions, and costly reversible actions (placeholder overwrite of user-entered data; an email that cannot be recalled). Split high work with [graceful-change](../../../shared/graceful-change.md). After tests and deterministic checks pass, medium and high follow [recoverable-change](../../../shared/recoverable-change.md).

Stack order stays safest-first ([small-mrs](../../../shared/small-mrs.md)).
