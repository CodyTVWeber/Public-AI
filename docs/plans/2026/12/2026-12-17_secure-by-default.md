# Secure by default

Date: 2026-12-17
**Branch:** `cursor/verify-jwt-default-08d5`
**Status:** implemented
**PR:** https://github.com/CodyTVWeber/Public-AI/pull/133

## Context

Stack-agnostic floor: every resource defaults to private / secure settings on. Public or anonymous exposure needs a documented opt-in (named caller, why default auth/privacy cannot apply, compensating control). Supabase edge `verify_jwt = true` is one example beside DB RLS, private APIs, and private storage—not the whole rule.

- Assess: size small, vagueness low, `suggest_align` false
- Align skipped: host cannot wait; kickoff named complete scope
- Request: broaden PR #133 in place
- Read from: `origin/main`; work on PR #133 branch

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule home | `shared/secure-by-default.md` (delete-replaced from `verify-jwt-default.md`) | Keep JWT-only rule; invent top-level `security/` |
| Scope | All resource classes (data, functions, APIs, storage, other surfaces) | Edge/serverless only |
| Examples | Table of stacks; Supabase `verify_jwt` one row | Rule body = only `verify_jwt` |
| Index | `pack-rules-index` + `shared/README` + setup-repo mirror | Always-on `AGENTS.md` bullet |

## Why this approach

Same install pattern as other on-demand floors. Delete-replaced: prior `verify-jwt-default` paths leave in the same change.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rule | Floor rename + indexes + mirror + review pointer | docs | none | `shared/secure-by-default.md`, delete `verify-jwt-default.md` pairs, indexes, `repo/ai-setup/AGENTS.md`, `review-security` |

## Concrete steps

1. Add `shared/secure-by-default.md`; delete `shared/verify-jwt-default.md` and assets twin.
2. Repoint `pack-rules-index`, `shared/README`, `repo/ai-setup/AGENTS.md`, `review-security`.
3. `check-copies.sh --fix`; confirm assets copy.
4. Update this plan; retitle PR #133.
5. Run checks; push branch; wait for CI.

## Criteria

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| C-1 | Rule states resources default private / secure settings on | rule file | kickoff |
| C-2 | Public/anonymous opt-in needs named caller, why default cannot apply, compensating control | rule file | kickoff |
| C-3 | Supabase `verify_jwt` is one example among other stacks, not the whole rule | rule Examples | kickoff |
| C-4 | Prior `verify-jwt-default` paths and refs removed; `secure-by-default` indexed and mirrored | paths | kickoff |
| C-5 | Docs Current; no app-specific names; checks green on the PR branch | verify | kickoff |

## Risks

- Example table can look stack-prescriptive; keep rows illustrative and say other stacks use the same default

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped. Scripts: `check-copies.sh`, `lint-docs.sh`, `check-links.sh`, `check-privacy.sh`, `repo/run-all.sh --changed origin/main`.

## Out of scope

- Deterministic hook that fails undocumented public/anonymous exposure
- App-repo migrations that flip existing resources
