# Risk tiers

Risk follows the shape of the change. Who may merge each tier: `merge-policy.md`. Other files point here for the tier only.

A PR takes the **highest** tier it touches.

`scripts/classify-tier.sh` answers two questions, prints the highest, names who approves, and prints a reason per file. Unknown shape falls back to the path tier. A protected path never lowers. Raise a tier when the diff warrants it. A manifest hit that only bumps a dependency already in the manifest is low. Adding or removing one stays high. Consumer restriction files may raise a matched path; they never lower one.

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

## One-way risk ratchet

Consumer files live at `.ai/risk/restrictions/<YYYY-MM-DD>-<slug>.yml`. The pack validator is `scripts/check-restrictions.mjs`. `scripts/classify-tier.sh` folds valid files into path tiers when `scripts/fold-restrictions.mjs` sits beside it. A missing helper leaves path tiers unchanged.

| Field | Rule |
| --- | --- |
| `min_risk` | `medium` or `high` only |
| Matchers | `path` / `paths` glob, `table` / `tables`, `column` / `columns`, `function` / `functions` |
| `reason` | Why the floor rose |
| `source` or `evidence` | Ledger fingerprint, monitor report, or revert |

Allowed fields raise risk. Unknown fields, `allow`, `exempt`, `max_risk`, `lower`, and `risk` fail the validator. An existing restriction file stays byte-identical: edit or delete fails. CI runs the validator.

| Diff shape | Risk |
| --- | --- |
| Add new restriction files only | Low |
| Modify or delete an existing restriction | High |
| Classifier or ratchet code in this pack | High |

`scripts/propose-restriction.mjs` turns a PROD failure, auto-revert, or previous-fix-failed event plus a ledger fingerprint into one new restriction file. The factory runner may call it later.
