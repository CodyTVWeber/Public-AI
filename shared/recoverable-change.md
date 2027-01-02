# Recoverable change

After TDD, tests, and deterministic checks pass, a medium or high change follows this sequence. Low stays on the existing verify path. Tiers: [risk-tiers](../repo/ai-risk/rules/risk-tiers.md). Hosted database apply path: [hosted-database-changes](hosted-database-changes.md).

The pipeline carries low, then medium, then high, with measures that make even irreversible-looking changes recoverable.

Medium includes function, endpoint, and server-function changes. High includes database structure and migrations. Concerns: data loss, other irreversible actions, and costly reversible actions (placeholder overwrite of user-entered data; an email that cannot be recalled).

## Sequence

1. Isolated local bubble. Full local environment including the backend, realistic data, the real app through the scenarios the change needs. Mocks alone do not count. Scenario tests need not be kept.
2. Evidence. Observe the state change, confirm data reached the deeper system, confirm expected logs show the path taken.
3. Backup. Before any deployed environment changes, full backup of database structure and test data for each persistent environment (TEST and PROD), so a blown-up environment can be restored. Medium and high hosted applies also require a verified pipeline backup in each environment ([hosted-database-changes](hosted-database-changes.md)). Check: `repo/ai-risk/scripts/check-backup-evidence.sh`.
4. Monitor. After deploy, read-only, unless a safe fake path exists: a fake or test account in prod, isolated from real data, that acts like a user to prove prod is up.

## Recover

Prefer fix-forward over revert. Database migrations are not easily reversible. Revert only when unavoidable. Bad hosted apply: [hosted-database-changes](hosted-database-changes.md#bad-apply).

## Deploy model

Hosted database and related apply: PR proof on a disposable preview → merge → pipeline applies the exact commit to TEST → after TEST passes, promote that same commit to PROD. TEST and PROD end each release in sync. Previews are disposable. Detail: [hosted-database-changes](hosted-database-changes.md).

## Review

Extremely risky changes: human reviewer floor in [merge-policy](../repo/ai-risk/rules/merge-policy.md#floors-in-every-profile).

## Open

Dark-deployed functions and endpoints, whether every endpoint gets a developer set of pages, and whether that conflicts with database branching: [dark-endpoint](dark-endpoint.md). Just-in-time credentials: [secure-by-default](secure-by-default.md).
