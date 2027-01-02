# Hosted database changes

One pipeline for every human or AI change to a hosted database: migrations, seeds, backfills, server functions, scheduled jobs, environment settings. CI/CD is the only applier. No manual apply by a human or an agent. Tooling: [release-pipeline](release-pipeline/README.md).

## Seeds

Migration seed rows are normally none. Seed only structural data that drives app behavior (example: a fixed set of roles every install has). Never seed business data (specific locations, customers, products); apps stay generic. Structural seed INSERT into a table created in the same change stays Low; business seed does not ([risk-tiers](../repo/ai-risk/rules/risk-tiers.md)).

## Flow

1. **PR.** Add a migration file. CI fails if a committed migration is edited, renamed, or deleted unless an approved repair. CI builds full history on a fresh database, applies the added migration to a disposable TEST preview with synthetic data, runs database and access tests. Skipped or failed check blocks merge.
2. **Merge.** One release at a time. Gate by tier below.
3. **TEST.** Drift check → required backup → apply the exact merged commit → deploy app → verify versions, schema, behavior.
4. **PROD.** Only after TEST passes: promote that same commit; same steps. Add structures first so prior and next app versions both work; drop unused structures in a following release.

TEST and PROD end every release on the same migration versions and contents. A failed step pauses further releases until they match. Previews are disposable.

## Credentials and writers

Separate TEST and PROD change credentials live in protected pipeline environments; only default-branch jobs read them. PR checks get no write access to TEST or PROD. No change credentials on laptops, `.env`, or agents; rotate any that were there. Monitoring is read-only. App runtime secrets are not migration credentials. One writer; turn off host auto-apply when the pipeline takes over. Workflow and pipeline-script changes are High; a PR cannot rewrite the checks that judge it.

## Gates

| Tier | Examples | Gate |
| --- | --- | --- |
| Low | Additive migration with locked-down access; unused-code removal with `Graceful-Step: contract` | Auto-merge and auto-promote after checks pass |
| Medium | Compatible change to existing behavior | Owner approval before merge, then automatic. Prefer split into Low graceful steps ([graceful-change](graceful-change.md)) |
| High | Drop, rename, tighten, rewrite data, unknown SQL, loosen access; pipeline or credential changes | Owner approval once before merge, then automatic |
| Repair | Bad apply, drift, restore | Owner approval every time |

Approval covers one specific diff and expires if that diff changes. Pipeline takes and verifies a backup in each environment before medium and high applies. Dropping data stays High.

## Immutable history

Never edit a migration committed to the default branch. Fix with another migration. Sole exception: surgical edit of the failed migration or its history record while repairing a bad apply, only when a forward-fix migration cannot work. Gate: `repo/ai-risk/scripts/check-migration-repair.sh` (trailers `Repair-Approved-By` — human adds — and `Backup`).

## Bad apply

1. Pipeline stops and alerts. No automatic retries or repairs.
2. Take and verify a backup of every affected environment.
3. Owner approves one specific repair. Prefer a forward-fix migration. Surgical edit only when forward fix cannot work. Restore from backup only if data was lost.
4. Run the repair through the pipeline (TEST first when TEST is affected). Verify repo, TEST, and PROD match. Resume releases. Save a dated incident note.

No emergency-credential or break-glass-credential path.

## Drift

Read-only check before merge, before and after each apply, and on a schedule. Compares migration versions, file checksums, schema, and access policies across repo, TEST, and PROD. Mismatch blocks releases and alerts the owner. Never auto-fixes.

## Open

Pipeline down and an urgent fix is required: undecided. Wait for the pipeline; do not invent an emergency credential.
