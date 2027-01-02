---
name: review-data
description: Review a diff that touches schema, migrations, models, or queries: reversibility, locking, backfill, integrity, data loss. Use when review's stages.sh turns it on, or alone for "review the migration".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-data

Findings format: [review](../review/review.md). Read-only. Never edit code.

## Check

- Migration follows [graceful-change](../../../shared/graceful-change.md). Destructive step = its own change
- A migration committed to the default branch is not edited; fix with a new migration ([hosted-database-changes](../../../shared/hosted-database-changes.md))
- Locks and runtime on large tables. Backfill batched and safe to re-run
- Nullability, defaults, constraints, indexes match read and write patterns
- Transactions cover writes that must succeed together. Queries parameterized
- Code rollback leaves data readable. No data loss on revert
- Personal or sensitive columns named, protected, retention covered
- Behavior of a migration is a query after every migration, not the file text

## Not here

Query speed at scale → review-concurrency (N+1, unbounded reads). Slow query or lock: [speed-up database](../../../engineering/speed-up/references/database.md).
