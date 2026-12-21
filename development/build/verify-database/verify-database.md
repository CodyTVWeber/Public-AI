---
name: verify-database
description: PR proof for a database change, via the shared success predicate. Use when verify-change dispatches a migration or schema diff before merge.
---

# Verify database

Timing: pull request, before merge.

## Command

```bash
development/shared/success/scripts/define.sh --type database --where local
```

## Procedure

Follow [database](../verify-change/references/database.md). Steps are BEFORE, APPLIED, AFTER, ROLLED_BACK from stdout. A unit test that reads one migration file is not that proof. Medium and high database changes also follow [recoverable-change](../../../shared/recoverable-change.md).

## Route

Stdout `route` is PR Proof. Paste reviewer script output into the Proof table. Evidence kinds come from stdout `evidence`. A runtime change also has a **Diagram** section.

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.