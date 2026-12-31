# Graceful change

A graceful change is reversible. High-risk work splits into low-risk steps. Those steps auto-merge when the tier is low. Tiers: [risk-tiers](../repo/ai-risk/rules/risk-tiers.md).

## Steps

| Step | Shape | Rollback |
| --- | --- | --- |
| Expand | Additive, optional, inert, or flagged. Existing callers keep working | Remove the unused addition |
| Migrate | Dual read and write, backfill, then a flag flip with an instant flip-back | Flip the flag back |
| Contract | Required on the replacement, then remove the replaced path last | Restore the replaced path from git |

Each step names its rollback before it lands.

## Data

A data step takes a backup and records restore evidence before the store changes ([recoverable-change](recoverable-change.md)).

## Split

Plan medium and high work as these steps when a split exists ([small-mrs](small-mrs.md)). Contract is required ([delete-replaced](delete-replaced.md)).
