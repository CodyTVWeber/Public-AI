---
paths:
  - "**/*.sql"
  - "**/*.{test,spec}.*"
  - "**/migrations/**"
---
# Database outcome tests

A test of database behavior queries the database after every migration, in order (`pg_get_functiondef`, `information_schema`, `pg_policies`, or the catalog that holds the object). The text of one migration file is not that outcome.

| Kind | What it proves |
|---|---|
| Outcome test | State after all migrations applied, in order |
| Single-file quote | A string naming one `.sql` migration path or filename |
| Migrations scan | Every file under a migrations directory with no data writes and no secrets |

A scan of every file in a migrations directory is a file rule, not a claim about the database.

Enforced by `shared/check-db-outcome.sh` on test files added or modified versus `BASE`, untracked test files, `--staged` for pre-commit, and `--all` for a full scan. A path regex in `.dboutcomeexempt` skips a file.

Fails when a quoted string (single, double, or backtick) names one migration file: a path whose segments include a configured migration directory from `.ai/stack-paths.json` (`migrationDirs`; defaults `db/migrations/`, `db/migrate/`, `prisma/migrations/`) and that ends in `.sql` with no `*` or `?` (a `../` or `./` prefix still counts), or a bare name of eight or more digits, then `_` or `-`, a stem, then `.sql`. Glob patterns such as `db/migrations/*.sql` do not fail. A directory read in the same file does not cancel a single-file quote.

Slow database tests or queries: [speed-up database](../engineering/speed-up/references/database.md).

Review: a path built without a filename literal may still be that bug; the script does not dataflow-analyze `join(dir, name)`. Consumer layout: [stack-paths](stack-paths.md).
