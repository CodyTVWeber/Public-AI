# Database proof

The predicate is `development/shared/success/scripts/define.sh --type database --where local`. This file is the procedure.

A migration is proved by a script a reviewer re-runs on a local database. A unit test that reads one migration file does not prove the database. The local database is part of the isolated local bubble in [recoverable-change](../../../../shared/recoverable-change.md): realistic data, the real app through the scenarios the change needs. Evidence includes the state change, data in the deeper system, and logs of the path taken.

| Line | Means |
| --- | --- |
| BEFORE | Object state on the local database |
| APPLIED | Migration files absent from the consumer migration history table (`.ai/stack-paths.json` `migrationHistoryTable`, default `schema_migrations`), in filename order |
| AFTER | Same object after those files, inside the open transaction |
| ROLLED_BACK | `yes`. The local database is unchanged |

The script exits 0 only when AFTER is the claimed outcome. Paste that stdout into the pull request Proof table. Try it is the script path.

Kinds: `query` and `script`. Local data only. No production rows and no secrets.

## Drift

Hosted apply and repair path: [hosted-database-changes](../../../../shared/hosted-database-changes.md).

A read-only drift check runs before merge, before and after each apply, and on a schedule. It compares migration versions, file checksums, actual schema, and access policies across the repo, TEST, and PROD. It reports mismatches (remote versions missing from the repo, repo versions missing from the remote, checksum or schema/policy drift).

On drift: stop. Block releases. Alert the owner. Never auto-fix, force-push, or repair history automatically. Prefer a forward-fix migration through the pipeline, or a targeted owner-approved history repair after a verified backup and a schema comparison ([hosted-database-changes](../../../../shared/hosted-database-changes.md#bad-apply)). Reset only a disposable preview or disposable TEST project, and only with owner approval. TEST and PROD must end each release in sync.
