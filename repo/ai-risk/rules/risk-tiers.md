# Risk tiers

Risk follows the shape of the change. Who may merge each tier: `merge-policy.md`. Other files point here for the tier only.

A PR takes the **highest** tier it touches.

`scripts/classify-tier.sh` answers two questions, prints the highest, names who approves, and prints a reason per file. Unknown shape falls back to the path tier. A protected path never lowers. Raise a tier when the diff warrants it. A manifest hit that only bumps a dependency already in the manifest is low. Adding or removing one stays high. Consumer restriction files may raise a matched path; they never lower one.

## Two questions

1. Protected path? High, always. The list is `protectedPathGlobs` in `.ai/stack-paths.json` (pack defaults in `shared/stack-paths.mjs`). Surfaces: CI and workflow files, git hooks, files governing agents (rules, agent config, merge policy, code owners), auth and access control, secret storage. Shrink the list in that config.
2. Otherwise rate the diff shape.

| Tier | Shape |
| --- | --- |
| Low | Additive or inert. Additive SQL with ROW LEVEL SECURITY on every created table and locked-down grants. Nullable column or constant default. Function or endpoint with no callers. Code behind an off flag. Flag flip with instant revert. Removal of a path nothing uses |
| Medium | Changes behavior existing callers rely on and cannot be split |
| High | Destructive or tightening: drop, rename, NOT NULL, stricter constraint, data rewrite |

A migration-only change is Low when every statement is on the additive allow list and every guardrail holds. Unknown SQL is not Low. Parse is conservative.

Allow list: CREATE TABLE, VIEW, INDEX, FUNCTION, TYPE, SCHEMA; ADD COLUMN that is nullable or has a constant default; policies that restrict rows on a table created in the same change; COMMENT; seed INSERT into a table created in the same change; ALTER TABLE ENABLE or FORCE ROW LEVEL SECURITY on a table created in the same change; REVOKE that keeps access closed, including FROM public or anon; GRANT on a table to authenticated or a privileged server role is Low when ROW LEVEL SECURITY is on; GRANT EXECUTE on a function created in the same change to authenticated or a privileged server role.

Guardrails: every created table enables ROW LEVEL SECURITY in the same change. No DROP, RENAME, ALTER TYPE, or other ALTER of an existing object. No CREATE OR REPLACE. No DELETE, UPDATE, or TRUNCATE. GRANT or policy that opens anon, public, or `USING (true)` stays not Low. `WITH CHECK (true)` is not Low. GRANT EXECUTE on a function not created in the same change is not Low. No SECURITY DEFINER. No change to auth or storage schemas. CREATE TRIGGER is unknown SQL.

Path fallback still marks a migration path High until the shape classifier rates the SQL. A consumer risk-tiers file that marks every migration path High stays High until that file records an opt-in and lets classifier shape decide.

Path fallback still marks tests, docs, copy, and non-production config values low; application code medium; manifests, data-store scripts, scheduled jobs, and production config high. Fast-track allowlists reuse that low band ([fast-track](../../../shared/fast-track.md)). Pipeline stage depth (`fast` when fast-track eligible, else this tier): [tier-depth](../../../shared/tier-depth.md).

Medium and high concerns: data loss, other irreversible actions, and costly reversible actions (placeholder overwrite of user-entered data; an email that cannot be recalled). Split high work with the graceful approach in [graceful-change](../../../shared/graceful-change.md). After tests and deterministic checks pass, medium and high follow [recoverable-change](../../../shared/recoverable-change.md).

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
