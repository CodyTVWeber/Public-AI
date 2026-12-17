# Verify JWT default

Date: 2026-12-17
**Branch:** `cursor/verify-jwt-default-08d5`
**Status:** implemented

## Context

Edge and serverless HTTP endpoints must keep JWT verification on by default. Disabling it needs a written hard requirement that names the external caller, why JWT cannot apply, and the compensating auth control. Rule is generic pack content (no app names).

- Assess: size small, vagueness low, `suggest_align` false
- Align skipped: host cannot wait; kickoff named complete scope
- Request: this kickoff message
- Read from: `origin/main` @ `b7bb49a`

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule home | New `shared/verify-jwt-default.md` | Fold into review-security only (implementers miss it); invent top-level `security/` (not a spoken domain here; `shared/` already holds floors) |
| Index | `pack-rules-index` + `shared/README` + setup-repo mirror | Always-on `AGENTS.md` bullet (burns eager context; only edge/serverless changes need it) |
| Portable install | Short section in `repo/ai-setup/AGENTS.md` | Skip ai-setup (consumers that install user rules would miss the floor) |
| Review pointer | One bullet in `review-security` | Duplicate the full rule in the skill |

## Why this approach

Same pattern as other on-demand floors (`data-sufficiency`, `memory-hygiene`): canonical `shared/*.md`, `check-copies` mirror, index + README, skill points at the rule.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rule | Floor + indexes + mirror + review pointer | docs | none | `shared/verify-jwt-default.md`, `shared/README.md`, `shared/pack-rules-index.md`, `repo/setup-repo/assets/rules/*`, `repo/ai-setup/AGENTS.md`, `development/review/review-security/review-security.md` |

## Concrete steps

1. Add `shared/verify-jwt-default.md` (default on; disable only with named caller + why + compensating control).
2. Index in `shared/pack-rules-index.md` and table row in `shared/README.md`.
3. `repo/setup-repo/scripts/check-copies.sh --fix`; confirm assets copy.
4. Portable pointer in `repo/ai-setup/AGENTS.md`; one Check bullet in `review-security`.
5. Run `check-copies.sh`, docs/link lint as applicable, `repo/run-all.sh --changed origin/main`.

## Criteria

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| C-1 | Rule states `verify_jwt` defaults `true` for edge/serverless endpoints | rule file | kickoff |
| C-2 | Disable path requires documented hard requirement: named caller, why JWT cannot apply, compensating control | rule file | kickoff |
| C-3 | Rule is generic (no app/product names) and lives under `shared/` with setup-repo mirror + indexes | paths | kickoff |
| C-4 | `check-copies.sh` exit 0; relevant Public-AI tests/linters green on the diff | verify | kickoff |

## Risks

- Name `verify_jwt` is a common platform config key; keep examples generic (webhook, cron, device) so the rule stays stack-neutral

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped. Scripts: `check-copies.sh`, `lint-docs.sh` / `check-links.sh` as touched, `repo/run-all.sh --changed origin/main`.

## Out of scope

- A deterministic grep/hook that fails `verify_jwt = false` without docs
- App-repo migrations that flip existing functions
