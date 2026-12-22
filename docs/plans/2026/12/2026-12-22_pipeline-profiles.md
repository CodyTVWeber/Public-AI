# Pipeline profiles

Date: 2026-12-22
**Branch:** `cursor/pipeline-profiles-0e64`
**Status:** implemented on the branch

## Context

Repos repos need different default change chains and UI proof depth. Keep `.mr-size` for PR slicing and risk. Anchor pipeline policy on `.ai/verify.json` and `verify-change_resolve.sh`. Align: `docs/align/pipeline-profiles/` (scratch). Confirmed by kickoff author. Do not push `main`. Do not merge.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Declaration home | `.ai/verify.json` keys `profile`, `ui_verify` | Extend `.mr-size`; new `.ai/pipeline.json` |
| Resolver | `verify-change_resolve.sh` emits `profile`, `default_chain`, `ui_verify` | Infer at each skill |
| Detect field | `recommend.pipeline_profile` (install `profile` unchanged) | Overload bootstrap profile name |
| `default_chain` shape | JSON array of phase names from align | Chain acronym string only |
| Lite UI | Screenshots + Try it; skip dark scheme, walkthrough video, era/anti-ai-slop | Soft-score critics |

## Why this approach

Verify already resolves repo gates from `.ai/verify.json`. Extending that file keeps one declaration. Scripts remain the source of truth; skills read resolve output.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| resolve | Profile + ui_verify + default_chain in resolve and tests | support | none | `verify-change_resolve.sh`, tests, fixtures, `verify-change_repo-declaration.md` |
| pipeline-docs | change-pipeline, automation-table, verify-change/verify-ui skills | docs | resolve | `shared/change-pipeline.md`, assets copy, skill md |
| setup | detect recommend + bootstrap write `.ai/verify.json` | support | resolve | `detect_recommend.mjs`, new detect helper, steps, tests |
| cloud-docs | Non-npm cloud VM skill wiring | docs | setup | `repo/setup-repo/README.md`, `packages/public-ai-sync/README.md` |

## Concrete steps

1. Extend resolve: defaults `profile=app`, `ui_verify=full`; validate enums; compute `default_chain` from profile + `ci`.
2. Update declaration doc and resolve tests (missing, each profile, override, bad values).
3. Document profiles in `shared/change-pipeline.md`; sync assets copy; update automation-table and skill script tables.
4. Add lite mode to `verify-ui.md` (full mode keeps skip-critics-is-bug).
5. Detect: recommend `pipeline_profile` from stacks/languages/CI; bootstrap writes `.ai/verify.json` with `profile` and `ci` (`local` when no CI).
6. README cloud-VM path: bootstrap in startup hook, or global `public-ai-user`.
7. Run resolve tests, detect/bootstrap tests, `repo/run-all.sh --changed origin/main`, privacy; open PR; do not merge.

## Acceptance criteria

| Id | Criterion | Slice |
| --- | --- | --- |
| AC-1 | Missing file → `profile=app`, `ui_verify=full`, full chain | resolve |
| AC-2 | Valid profile/ui_verify resolve; invalid exit 1 | resolve |
| AC-3 | Profile defaults chain and ui_verify; `ci: local` drops watch for docs/static-site | resolve |
| AC-4 | detect recommends `pipeline_profile` | setup |
| AC-5 | bootstrap `--apply` writes `.ai/verify.json` | setup |
| AC-6 | verify-ui documents lite | pipeline-docs |
| AC-7 | change-pipeline documents profiles; `.mr-size` slicing/risk only | pipeline-docs |
| AC-8 | READMEs document non-npm cloud-VM wiring | cloud-docs |
| AC-9 | Tests + privacy pass | this PR |

## Testing Strategy

- Script: `verify-change_resolve.test.sh` for AC-1–AC-3
- Script: detect-repo / bootstrap tests for AC-4–AC-5
- Script: ui_critics + docs/copy checks for AC-6–AC-8
- Suite: `repo/run-all.sh --changed origin/main` and privacy `--strict` for AC-9
- No product UI runtime; kinds empty for docs-only body proof

## Out of scope

- Merge or push to `main`
- Changing `.mr-size` semantics
- Replacing bootstrap install profiles
