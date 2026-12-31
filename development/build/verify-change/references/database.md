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

A read-only drift check compares the repo's migration versions with the remote migration history table on test and prod, before merge and after deploy. It reports two lists: remote versions missing from the repo, and repo versions missing from the remote.

On drift: stop and propose a per-version plan. Never force push or repair history automatically. Prefer committing the missing schema to the repo, or a targeted owner-approved history repair after a backup and a schema comparison. Reset only a disposable test project, and only with owner approval.
