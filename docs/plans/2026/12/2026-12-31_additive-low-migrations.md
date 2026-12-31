# Plan: Additive migrations as Low

**Date:** 2026-12-31
**Branch:** `cursor/additive-low-migrations-5df5`
**Status:** Ready for implement
**Risk tier:** High (classifier and agent-rule paths). Pack `.mr-size` `risk: none`.

## Context

Kickoff: purely additive database changes, especially new tables, classify as Low. Align: `docs/align/additive-low-migrations/` (scratch, uncommitted). Complete cloud kickoff is the request (`Request: none`). Base is `origin/main`. The open ratchet PR is raise-only and is not required.

Today `ai-risk_classify-shape.mjs` rates CREATE TABLE Low only with one file, no ALTER, and a rollback. Path fallback still marks migration paths High. Consumer risk-tiers files can still mark every migration path High until they opt in.

Standing principle: locked down by default, open only the minimum needed. A new table enables RLS. A grant or policy that opens access to anon, public, or a broad role is not Low.

## Why this approach

Parse SQL conservatively in a helper next to the shape classifier. Allow-list statements and guardrails decide Low. Unknown SQL stays not Low. Keep rollback and the one-file cap off the Low gate so a real additive table with RLS in the same file can pass. Copy any new helper through setup-repo so consumers receive it.

## Terms

| Term | Meaning |
| --- | --- |
| migration-only | Every changed path is a migration SQL file or its down file |
| additive | Allow-list statements and every guardrail holds |
| exposed schema | Default `public` |
| consumer opt-in | Consumer risk-tiers file lets classifier shape decide migration paths |

## Decisions

- Additive allow list and guardrails from the kickoff
- Branch from `main`, not the ratchet branch
- `CREATE OR REPLACE` is not Low
- `CREATE TRIGGER` is unknown SQL, so not Low
- `ALTER TABLE ... ENABLE/FORCE ROW LEVEL SECURITY` on a table created in the same change is allowed
- Every new table enables RLS in the same change
- GRANT or policy that opens anon, public, or a broad role (`USING (true)` for authenticated) is not Low
- Docs name expand/contract the graceful approach

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| additive-sql | Conservative additive SQL classifier, tests, setup-repo copy list | ~350 support | none | `repo/ai-risk/scripts/**`, `repo/setup-repo/scripts/lib/setuplib/steps_files.mjs` |
| additive-docs | Current risk-tiers, opt-in, changelog, AGENTS pointer | ~120 docs | additive-sql | `repo/ai-risk/rules/**`, `repo/ai-risk/README.md`, `repo/ai-risk/SKILL.md`, `AGENTS.md` |

## Concrete steps

1. Add failing tests named with AC ids for additive-pass, missing-RLS-fail, alter-existing-fail, drop-fail, replace-function-fail, mixed-file-fail, unknown SQL, open-grant-fail, broad-policy-fail, docs, changelog.
2. Extract `ai-risk_additive-sql.mjs`. Shape classifier calls it for migration and SQL paths.
3. Drop the one-file and rollback Low gates. Keep High for DROP, RENAME, NOT NULL add, data rewrite.
4. Add the helper to the setup-repo copy list.
5. Rewrite `risk-tiers.md` Low row and consumer opt-in. Name the graceful approach. Add dated changelog. Point AGENTS.md at the rule.
6. Run the named consumer SQL through the classifier. Do not edit that repo. Report verdicts in the PR body.

## Risks

- `CREATE TRIGGER` on a new table stays not Low (non-blocking align question)
- Later ratchet merge may conflict on `classify-tier.sh`
- Consumer human policy stays High until opt-in

## Monitoring plan

No runtime change: monitoring skipped.

## Criteria

| Type | Location |
| --- | --- |
| spec | docs/align/additive-low-migrations/spec.md |
| rfp | none |
| message | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | Additive SQL with RLS on every new table classifies Low | additive-sql | spec AC-1 |
| AC-2 | New table without ENABLE ROW LEVEL SECURITY is not Low | additive-sql | spec AC-2 |
| AC-3 | ALTER of an existing object is not Low | additive-sql | spec AC-3 |
| AC-4 | DROP is not Low | additive-sql | spec AC-4 |
| AC-5 | CREATE OR REPLACE of a function is not Low | additive-sql | spec AC-5 |
| AC-6 | Mixed migration and non-migration files are not Low | additive-sql | spec AC-6 |
| AC-7 | Unknown SQL is not Low | additive-sql | spec AC-7 |
| AC-8 | Current docs describe additive-Low, locked-down grants, consumer opt-in, and the graceful approach | additive-docs | spec AC-8 |
| AC-9 | Changelog records the loosening with date 2026-12-31 and the approval line | additive-docs | spec AC-9 |
| AC-10 | GRANT or policy that opens anon or public is not Low | additive-sql | spec AC-10 |
| AC-11 | Policy USING (true) or WITH CHECK (true) for a broad role is not Low | additive-sql | spec AC-11 |

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| api | happy, critical | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-10, AC-11 | `classify-tier.sh` JSON `tier` and per-file `why` | test |
| api | common | AC-8, AC-9 | Current risk-tiers text and the dated changelog line | test |

## Out of scope

- Editing the consumer repo
- Merging this PR or the ratchet PR
- Auto-merge of additive migrations in a consumer that has not opted in
