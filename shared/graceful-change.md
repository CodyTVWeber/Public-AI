# Graceful change

A graceful change is reversible. High-risk work splits into low-risk steps. Those steps auto-merge when the tier is low. Tiers: [risk-tiers](../repo/ai-risk/rules/risk-tiers.md).

Expand → migrate → contract (a parallel change) is the graceful approach: many small reversible steps from the live path to its replacement. Build the replacement beside the live path; switch behind a flag with automatic rollback (on failure, fall back to the live path); retire the live path once proven.

## Steps

| Step | Shape | Rollback |
| --- | --- | --- |
| Expand | Additive, optional, inert, or flagged. Existing callers keep working | Remove the unused addition |
| Migrate | Dual read and write, backfill, then a flag flip with an instant flip-back | Flip the flag back |
| Contract | Required on the replacement, then remove the replaced path last | Restore the replaced path from git |

Each step names its rollback before it lands. Each step logs its fallback and rollback triggers ([over-logging](over-logging.md)).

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

Same shape under the hood: add a column or table, dual write, backfill, flip reads, drop the replaced store last. A data step takes a backup and records restore evidence before the store changes ([recoverable-change](recoverable-change.md)).

After a column add, remove, or rename, readers tolerate both shapes until cached and offline clients refresh. Environment-specific config (schedules, secrets) is set per environment, not in migrations.

## Split

Plan medium and high work as these steps when a split exists ([small-mrs](small-mrs.md)). Contract is required ([delete-replaced](delete-replaced.md)).
