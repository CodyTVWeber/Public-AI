# Risk tiers

How risky a change is. Who may merge a change of each tier comes from the org's merge policy: `merge-policy.md`. Other files point here for the tier only.

A PR takes the **highest** tier it touches. Copy change + migration = high.

`scripts/classify-tier.sh` maps paths to tiers by glob (`--help` lists them), prints the highest, and names who approves under the active profile. It judges paths, not diffs, except restriction files under `.ai/risk/restrictions/`. Raise a tier when the diff warrants it (e.g. script the pipeline starts running). Only lowering allowed: a manifest hit that only bumps a dependency already in the manifest is low. Adding or removing one stays high. Consumer restriction files may raise a matched path; they never lower one.

## Tiers

| Tier | What it means | Typical paths |
|---|---|---|
| Low | Easy to see, easy to undo, contained to one place | Existing screen, including what it saves. Copy, styling, design-system text. Tests only. Docs that don't govern agents. Version bump of dependency already in manifest. Script committed but not run by pipeline, hooks, or app |
| Medium | Changes behavior other code or users rely on; revert fixes it | Application logic and services. Function, endpoint, and server-function changes (reuse an existing one first; name what you looked at). Public API surface added |
| High | Hard to undo, or controls how everything else is built, checked, run, or secured | Schema migrations and other database structure changes. CI and workflow files. Git hooks. Scripts that apply, back up, restore, or schedule a data store. Scripts section of package manifest. Adding or removing a dependency. Files governing agents (rules, agent config, code owners, merge policy). Auth and access control. Scheduled jobs. Secret storage. Config that can point a non-production env at production |

Medium and high concerns: data loss, other irreversible actions, and costly reversible actions (placeholder overwrite of user-entered data; an email that cannot be recalled). After tests and deterministic checks pass, those tiers follow [recoverable-change](../../../shared/recoverable-change.md).

Org may move a path between tiers in its copy of this file. Moving a path down needs designated owner's approval in its own PR.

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

## Same change, two speeds

Safe step can still touch a high path. Tier = who approves; shape = which step lands first. Clients keep the prior bundle until updated. A drop shipping in the same release as code that stops reading the shape it replaces breaks clients on the prior bundle.

| Change | Safe step | Risky step |
|---|---|---|
| Adding a column or function parameter | Add it optional. Ship callers | Make it required only after those callers and data are in place |
| Rule on a column | Loosen it | Tighten it, only after every existing row already fits |
| Removing a column | Deprecate it. Stop writes. Move the data | Delete it after those three |

Destructive data changes (drop, rename, top-level data write) are high and carry a written rollback note. One migration PR at a time; a migration is ordered after everything already on the default branch.

## Stack order

Order a stack safest-first: mechanical work, then inert or additive, then cutover. That order is the small-MR rule (`../../../shared/small-mrs.md`). It does not lower a tier: an additive migration is still high, and still lands before the migration that drops the column it replaces.
