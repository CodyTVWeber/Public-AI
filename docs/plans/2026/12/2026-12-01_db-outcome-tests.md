# Database outcome tests

Date: 2026-12-01
**Branch:** `plan/db-outcome-tests`
**Status:** draft

## Context

Read from: `origin/main` `8896268` (`chore: bump public-ai-sync 0.0.14`).

A test in [bolt-jojos-shaved-ice#420](https://github.com/CodyTVWeber/bolt-jojos-shaved-ice/pull/420) reads `supabase/migrations/20261115120000_fetch_reviews_invoker_timeout.sql` and asserts `timeout_milliseconds => 30000`. A second case reads one older migration and asserts that file lacks the timeout. The pull request body also checked `pg_get_functiondef` on a migrated database. The automated test never does.

Public-AI `rules/` and `skills/development/review/review-tests/review-tests.md` do not say what a database test asserts. `scripts/lint/` has no check for a test that quotes one migration file. Open pull requests on `CodyTVWeber/Public-AI`: none.

Align skipped: the user named the repo and the defect.

## Terms

| Term | Meaning |
| --- | --- |
| Outcome | The database after every migration file has been applied, in order |
| Single-file test | A test that quotes one migration `.sql` path or filename and treats that text as the result |
| Migrations directory | `supabase/migrations/`, `db/migrations/`, `db/migrate/`, or `prisma/migrations/` |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| What a behavior test asserts | A query after every migration (`pg_get_functiondef`, `information_schema`, `pg_policies`, or the catalog that holds the object) | Folding SQL text in order. One file. A string inside one file |
| What the script fails | A test file that quotes one migration file | A dataflow analysis of `join(dir, name)`. Review covers a path with no filename literal |
| When it runs | Test files added or modified versus `BASE`, plus untracked. `--staged` for the hook. `--all` optional | Failing a repo for tests already on the default branch |
| Where it is wired | Rule, `AGENTS.md` script row, `TOOLS`, npm CI templates, `install-hooks.sh`, review-tests, review-data | Hiding the check inside `code-quality-check.sh` or `lint-docs.sh` |

## Why this approach

One migration file is not the schema. A later migration can replace the object, and a test of the earlier file stays green. The rule states the query. The script fails the quoted single file, which is the pattern in the pull request. A scan of every file in the migrations directory stays legal: that is a file rule (no data writes, no secrets), not a claim about the database.

## Concrete steps

One slice. One checkout. Worktrees are banned, so one implementer owns every file below.

1. Add `rules/db-outcome-tests.md` (under 40 lines). State the table in Decisions. Name `scripts/lint/check-db-outcome.sh`. A path regex in `.dboutcomeexempt` skips a file. The only in-repo line is `^scripts/tests/check-db-outcome\.test\.mjs$`.
2. One row in `rules/README.md`, `rules/deterministic-checks.md`, and the examples table in `rules/muscles-and-skeleton.md`. Run `scripts/lint/check-copies.sh --fix` so `skills/repo/setup-repo/assets/rules/` matches (`rules/*.md` except `README.md`).
3. One row in the `AGENTS.md` script table: `scripts/lint/check-db-outcome.sh [BASE|--staged|--all]`.
4. `scripts/lint/check-db-outcome.sh` execs `scripts/lint/check-db-outcome.mjs`. Exit 0 clean, 1 violations, 2 usage. Default `BASE` is `HEAD`. Selection matches `lint-docs.sh`: added and modified versus `BASE`, plus untracked. `--staged` is the index only. `--all` is every matching test file.
5. A test file matches `*.test.*`, `*.spec.*`, or `*_test.*` with extension `js`, `jsx`, `ts`, `tsx`, `mjs`, `cjs`, `go`, or `py`. Skip `node_modules`, `.git`, `.public-ai`, `dist`, `coverage`.
6. Fail when a quoted string (single, double, or backtick) is one migration file: a path under a migrations directory that ends in `.sql` and contains no `*` or `?`, or a bare name of 8+ digits, `_` or `-`, then a stem, then `.sql`. `supabase/migrations/*.sql` does not fail. A directory read in the same file does not cancel a single-file quote.
7. Stderr, one line per hit: `check-db-outcome: <path>: quotes migration file <name>. Assert the database after every migration, not this file.`
8. `scripts/tests/check-db-outcome.test.mjs` (`node --test`), temp git repos:
   - quoted `supabase/migrations/20261115120000_fetch_reviews_invoker_timeout.sql` → exit 1
   - quoted bare filename of that same shape → exit 1
   - quoted `prisma/migrations/20240101120000_init/migration.sql` → exit 1
   - `join(root, 'supabase/migrations', name)` with no filename literal → exit 0
   - `supabase/migrations/*.sql` → exit 0
   - test file with no migration string → exit 0
   - bad file already on `BASE`, a different file changed → exit 0
   - `--staged` sees a staged bad test
   - path matching `.dboutcomeexempt` → exit 0
   - `--help` → 0; unknown arg → 2
9. `.dboutcomeexempt` at the repo root with the test path above.
10. `packages/public-ai-sync/lib/tools.mjs`: `"check-db-outcome": "scripts/lint/check-db-outcome.sh"`. Do not bump `packages/public-ai-sync/package.json`. The bump workflow does that on `main`.
11. `scripts/install-hooks.sh` pre-commit calls `check-db-outcome.sh --staged` when the file is executable, beside `check-languages.sh`. Update the usage comment. Update `scripts/tests/install-hooks.test.sh` if it asserts that hook body.
12. After the docs-lint step, add `scripts/lint/check-db-outcome.sh "$AI_BASE"` to `skills/repo/setup-repo/assets/ci/github-ai-guardrails-npm.yml` and `gitlab-ai-guardrails-npm.yml`. One line in `skills/repo/setup-repo/assets/AGENTS.guardrails-sync.md` next to the docs-lint line.
13. `skills/repo/setup-repo/scripts/lib/setuplib/steps_files.mjs`: copy `lint/check-db-outcome.sh` and `lint/check-db-outcome.mjs` next to `lint/check-languages.sh`. One assertion in `skills/repo/setup-repo/scripts/tests/bootstrap.test.sh`.
14. `skills/development/review/review-tests/review-tests.md`: a test that quotes one migration file does not prove database behavior. Ask for a query after every migration. A path built without a filename literal is still that bug.
15. `skills/development/review/review-data/review-data.md`: one line. Behavior of a migration is a query after every migration, not the file text.

## Acceptance criteria

- AC-1: `rules/db-outcome-tests.md` states the query-after-all-migrations rule and names the script
- AC-2: `node --test scripts/tests/check-db-outcome.test.mjs` passes, including the exit-1 cases
- AC-3: `scripts/lint/check-copies.sh` exits 0
- AC-4: `TOOLS` maps `check-db-outcome` to the shell script
- AC-5: Both npm CI templates and the pre-commit hook invoke the script
- AC-6: review-tests and review-data each say a single migration file is not the outcome

## Out of scope

- Edits in `bolt-jojos-shaved-ice`, including the pull request 420 test and that repo's copied `.github/workflows/ai-guardrails.yml`
- A SQL interpreter, a live database in this pack, or failing tests already on a consumer's default branch
- `github-ai-guardrails.yml` and `gitlab-ai-guardrails.yml` (those call `scripts/clean-code/`, not `scripts/lint/`)
- Hand-editing `packages/public-ai-sync/package.json` version

## Manual verification

- `node --test scripts/tests/check-db-outcome.test.mjs`
- `scripts/lint/check-db-outcome.sh --all`
- `scripts/lint/check-copies.sh`
- `scripts/lint/lint-docs.sh`
