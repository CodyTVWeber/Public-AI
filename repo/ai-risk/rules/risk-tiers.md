# Risk tiers

Risk follows the shape of the change. Who may merge each tier: `merge-policy.md`. Other files point here for the tier only.

A PR takes the **highest** tier it touches.

`scripts/classify-tier.sh` answers two questions, prints the highest, names who approves, and prints a reason per file. Unknown shape falls back to the path tier. A protected path never lowers. Raise a tier when the diff warrants it. A manifest hit that only bumps a dependency already in the manifest is low. Adding or removing one stays high.

## Two questions

1. Protected path? High, always. The list is `protectedPathGlobs` in `.ai/stack-paths.json` (pack defaults in `shared/stack-paths.mjs`). Surfaces: CI and workflow files, git hooks, files governing agents (rules, agent config, merge policy, code owners), auth and access control, secret storage. Shrink the list in that config.
2. Otherwise rate the diff shape.

| Tier | Shape |
| --- | --- |
| Low | Additive or inert. Additive SQL with ROW LEVEL SECURITY on every created table and locked-down grants. Nullable column or constant default. Function or endpoint with no callers. Code behind an off flag. Flag flip with instant revert. Declared code contract removal that is deletion-only with no remaining references ([graceful-change](../../../shared/graceful-change.md#contract)) |
| Medium | Changes behavior existing callers rely on and cannot be split |
| High | Destructive or tightening: drop, rename, NOT NULL, stricter constraint, data rewrite. Data contract drops stay here; they are not auto-low |

A migration-only change is Low when every statement is on the additive allow list and every guardrail holds. Unknown SQL is not Low. Parse is conservative.

Allow list: CREATE TABLE, VIEW, INDEX, FUNCTION, TYPE, SCHEMA; ADD COLUMN that is nullable or has a constant default; policies that restrict rows on a table created in the same change; COMMENT; structural seed INSERT into a table created in the same change (fixed roles or equivalent that every install needs; never business rows — locations, customers, products); ALTER TABLE ENABLE or FORCE ROW LEVEL SECURITY on a table created in the same change; REVOKE that keeps access closed, including FROM public or anon; GRANT on a table to authenticated or a privileged server role is Low when ROW LEVEL SECURITY is on; GRANT EXECUTE on a function created in the same change to authenticated or a privileged server role.

Guardrails: every created table enables ROW LEVEL SECURITY in the same change. No DROP, RENAME, ALTER TYPE, or other ALTER of an existing object. No CREATE OR REPLACE. No DELETE, UPDATE, or TRUNCATE. GRANT or policy that opens anon, public, or `USING (true)` stays not Low. `WITH CHECK (true)` is not Low. GRANT EXECUTE on a function not created in the same change is not Low. No SECURITY DEFINER. No change to auth or storage schemas. CREATE TRIGGER is unknown SQL.

Path fallback still marks a migration path High until the shape classifier rates the SQL. A consumer risk-tiers file that marks every migration path High stays High until that file records an opt-in and lets classifier shape decide.

Path fallback still marks tests, docs, copy, and non-production config values low; application code medium; manifests, data-store scripts, scheduled jobs, and production config high. Fast-track allowlists reuse that low band ([fast-track](../../../shared/fast-track.md)); contract eligibility is only linked, not restated. Pipeline stage depth (`fast` when fast-track eligible, else this tier): [tier-depth](../../../shared/tier-depth.md).

Medium and high concerns: data loss, other irreversible actions, and costly reversible actions (placeholder overwrite of user-entered data; an email that cannot be recalled). Split medium and high work into Low graceful steps when a split exists ([graceful-change](../../../shared/graceful-change.md)). After tests and deterministic checks pass, medium and high follow [recoverable-change](../../../shared/recoverable-change.md). Hosted database apply, credentials, immutable history, and repair gates: [hosted-database-changes](../../../shared/hosted-database-changes.md). Pipeline and credential changes stay High.

Stack order stays safest-first ([small-mrs](../../../shared/small-mrs.md)).
