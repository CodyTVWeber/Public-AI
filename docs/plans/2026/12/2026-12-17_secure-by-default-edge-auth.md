# Secure by default: Edge Functions service-to-service auth

**Date:** 2026-12-17
**Branch:** `cursor/secure-by-default-edge-auth-e02e`
**Status:** implemented

## Context

- Kickoff: generic reusable pattern for Edge Functions service-to-service auth beside `shared/secure-by-default.md`
- `shared/secure-by-default.md` already on `main` (stack-agnostic floor; Supabase `verify_jwt` is one example row)
- Align: `docs/align/secure-by-default/` (scratch); `Aligned: yes`; `Request: none`
- Vendor cite: https://supabase.com/docs/guides/functions/schedule-functions (Updated Oct 22, 2026)
- Read from: `origin/main` at plan branch creation
- Do not merge this PR to `main`

## Terms

| Term | Meaning |
| --- | --- |
| service-to-service | Caller that is not a signed-in end user (`pg_cron`, `pg_net`, edge-to-edge, trusted backend) using an opaque secret key |
| verify_jwt | Platform gate that requires a JWT before the handler runs |
| sb_secret | Opaque secret API key (`sb_secret_…`) on the `apikey` header |

## Why this approach

- Extend the existing floor; the cron/scheduler opt-in is already named there
- One claim owner for secure-by-default; no sibling file for the same path

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Placement (ADR 2026-12-17 edge-function-service-auth-placement) | Section inside `shared/secure-by-default.md` + mirror | New sibling rule; replace the floor |

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| s2s-section | Service-to-service section, mirror, index one-liners if needed | ~60 lines, 2–4 files | none | `shared/secure-by-default.md`, `repo/setup-repo/assets/rules/secure-by-default.md`, `shared/README.md`, `shared/pack-rules-index.md` |

## Concrete steps

1. Add a Current section to `shared/secure-by-default.md`:
   - Service-to-service callers (`pg_cron`, `pg_net`, edge-to-edge) using opaque `sb_secret_…` keep `verify_jwt = false` (gateway rejects non-JWT secrets; JWT-shaped `service_role` is not this credential)
   - Exact quote: `The function receives the secret key on the apikey header. To accept it, disable verify_jwt and use auth: 'secret'.`
   - Canonical URL: https://supabase.com/docs/guides/functions/schedule-functions
   - Handler MUST validate the secret / service-role key (or equivalent auth) before any work
   - Functions called only by signed-in users MUST keep `verify_jwt = true`
   - No app-specific names; no banned Current-doc time-relative wording
2. `repo/setup-repo/scripts/check-copies.sh --fix`
3. Tighten `shared/README.md` / `shared/pack-rules-index.md` one-liners only if they omit the pattern
4. Add `shared/tests/secure-by-default.test.mjs` covering AC-1…AC-6 (content + mirror)
5. Run `shared/lint-docs.sh`, `shared/check-links.sh`, `repo/check-privacy.sh`, `repo/run-all.sh --changed origin/main`
6. Commit, push, open PR to `main`; do not merge

## Risks

| Risk | Mitigation |
| --- | --- |
| Floor grows hard to scan | Keep one short section; no duplicate of the examples table |
| Quote drift | Canonical URL stays in the section |

## Monitoring plan

No runtime change: monitoring skipped.

## Criteria

### Sources

| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | none |
| reply | none |
| approval | none |

### Criteria

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | Rule states opaque `sb_secret_…` service callers keep `verify_jwt = false` | s2s-section | plan |
| AC-2 | Exact Supabase quote present | s2s-section | plan |
| AC-3 | Canonical schedule-functions URL present | s2s-section | plan |
| AC-4 | Handler must validate secret before work | s2s-section | plan |
| AC-5 | User-only callers keep `verify_jwt = true` | s2s-section | plan |
| AC-6 | Mirror and indexes in sync | s2s-section | plan |
| AC-7 | Docs, links, privacy, run-all pass | s2s-section | plan |
| AC-8 | PR to `main` stays unmerged | s2s-section | plan |

## Verification

No runtime change: pyramid skipped.

Local gates: `check-copies.sh`, `lint-docs.sh`, `check-links.sh`, `check-privacy.sh`, `run-all.sh`, `node --test shared/tests/secure-by-default.test.mjs`.

## Out of scope

- Merge or push to `main`
- App-specific examples
- Runtime Edge Function code in this repo
- Automated `verify_jwt` lint
- Replacing the stack-agnostic floor
