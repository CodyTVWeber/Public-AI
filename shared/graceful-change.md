# Graceful change

A graceful change is reversible. High-risk work splits into low-risk steps. Those steps auto-merge when the tier is low. Tiers: [risk-tiers](../repo/ai-risk/rules/risk-tiers.md).

Expand → migrate → contract (a parallel change) is the graceful approach: many small reversible steps from the live path to its replacement. Build the replacement beside the live path; switch behind a flag with automatic rollback (on failure, fall back to the live path); retire the live path once proven. Access-policy and protection swaps use the same shape: new protection first, then drop the old; never a window with no protection ([secure-by-default](secure-by-default.md#replacing-protection)).

## Steps

| Step | Shape | Rollback |
| --- | --- | --- |
| Expand | Additive, optional, inert, or flagged. Existing callers keep working | Remove the unused addition |
| Migrate | Dual read and write, backfill, then a flag flip with an instant flip-back | Flip the flag back |
| Contract | Required on the replacement, then remove the replaced path last. Code contract can be low when declared and proven unused | Restore the replaced path from git |

Each step names its rollback before it lands. Each step logs its fallback and rollback triggers ([over-logging](over-logging.md)).

## Contract

A **code contract** removes a path proven unused while the app keeps working. Rate it low when every condition holds; any miss keeps the existing tier ([risk-tiers](../repo/ai-risk/rules/risk-tiers.md)):

1. Diff only deletes code, files, routes, flags, or config (no additions beyond removing references or imports)
2. A reference scan finds no remaining references to the removed symbols or paths (classifier reuses the shape-diff importer scan)
3. The PR declares the step with a `Graceful-Step: contract` trailer or body line that names the earlier expand or migrate PR or flag
4. The path is not protected

A **data contract** (drop column, table, or bucket) is not auto-low. It keeps the backup plus restore-evidence rule from this file and [recoverable-change](recoverable-change.md), and its current tier. Fast-track and tier-depth do not restate these rules; they link here and to risk-tiers.

## Example

A replacement server function deploys beside the live one. The frontend calls the replacement behind a flag and falls back to the live function on error. Contract removes the live function once the replacement is proven.

```
async function loadThing(id) {
  if (flags.useReplacementLoader) {
    try {
      return await fetchReplacementThing(id)
    } catch {
      return await fetchLiveThing(id)
    }
  }
  return await fetchLiveThing(id)
}
```

## Data

Same shape under the hood: add a column or table, dual write, backfill, flip reads, drop the replaced store last. A data step takes a backup and records restore evidence before the store changes ([recoverable-change](recoverable-change.md)). A data contract drop stays on that path and is not auto-low.

Migrations, seeds, backfills, server functions, scheduled jobs, and environment settings (schedules, secrets, env toggles) go through the hosted pipeline only: immutable committed migrations, single writer, credentials, repair, drift ([hosted-database-changes](hosted-database-changes.md)). Prefer splitting medium work into these Low steps when a split exists.

After a column add, remove, or rename, readers tolerate both shapes until cached and offline clients refresh.

## Split

Plan medium and high work as these steps when a split exists ([small-mrs](small-mrs.md)). Contract is required ([delete-replaced](delete-replaced.md)).
