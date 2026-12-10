# Verify on app repos

Date: 2026-12-10
**Branch:** `cursor/verify-app-repos-01ce`
**Status:** implemented

## Context

`verify-change` and ship/watch assume a Public-AI-shaped repo: `## Verification` pyramid, `repo/run-all.sh --changed`, a plan sibling folder with `try-it.sh`, `gh pr edit`, hardcoded merge-policy paths, UI capture on the fast path, and an auto CI workflow. An app repo with a declared test gate (Vitest-proved client math) fails those gates and invents files.

Align skipped: host cannot wait. Task names nine gaps, the fixture dry run, and the checks.

Read from: `origin/main` `6e13f1f`.

Open PR #96 (`.automation.yml`) is scheduled jobs (`clean_code`, `health_sweep`, `speed`, `retro`, `deps`). It has no verify gate, end gate, merge-policy path, or CI mode. This change does not depend on it. Declaration is `.ai/verify.json`.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Declaration | `.ai/verify.json` at the app-repo root | Depend on unmerged `.automation.yml`; a second markdown policy |
| Pyramid heading | One table; `## Verification` canonical; `## Test layers` is the same section | Two formats; rewrite every existing plan |
| Writer | `atdd`, `script`, or `test` (`test` = declared gate) | Invent ATDD rows for a Vitest-proved module |
| Plan folder | Optional; omit when proof is the declared gate. Plan does not create it; verify does not author it | Parallel recipe that verify writes |
| Try it | B (plan-folder `.sh`), A (deployed URL), or C (clone + declared gate / test command) | Require `try-it.sh` for test-runner proof |
| Forge write | `post-description.sh` writes a fallback file and instructs the caller when `gh`/`glab` cannot write; exit 4 | Silent failure; skip posting with no file |
| Merge policy | Path from `.ai/verify.json` `merge_policy`, else `docs/rules/ai-merge-policy.md` | Hardcoded `repo/ai-risk/rules/merge-policy.md` |
| Evidence | Kinds follow change type: UI → capture/video; logic → gate stdout (`build`/`log`) | Fast path always captures UI |
| Quality gate | `ci`: `auto` (CI log), `local` (declared gate stdout), `dispatch` (trigger-and-wait, else local) | Assume every repo has an auto workflow |

## Why this approach

The miss is hardcoded Public-AI paths and a plan-folder recipe for proof that is already a test command. Resolve the repo's gate, then run it. Keep Public-AI defaults when the file is absent.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| declare | Resolve `.ai/verify.json`; run gate and end gate; merge-policy path | support | none | `verify-change_resolve.sh`, `verify-change_run.sh`, `merge-policy.sh` |
| pyramid | One Verification table; Test layers alias; writer `test` | support | declare | `check-pyramid.sh`, `check-pyramid.jq`, write-plan §1b, pyramid.md |
| proof | Try it C; optional evidence dir; forge fallback; kinds by change type | support | pyramid | `check-pr-body.sh`, `post-description.sh`, platter, kinds, proof-check callers |
| watch-docs | Quality gate reads `ci` from resolve | docs | declare | `watch.md`, watch SKILL, verify-change SKILL |
| fixture | Generic app-repo dry run | support | proof | `scripts/tests/fixtures/verify-change_app-repo/`, `verify-change_run.test.sh` |

## Concrete steps

1. `verify-change_resolve.sh [--repo DIR]`: JSON `{gate,end_gate,merge_policy,ci,ci_workflow,source,quality_gate}`. Missing file → Public-AI defaults.
2. `merge-policy.sh` with no file arg reads `merge_policy` from `.ai/verify.json` when present.
3. `check-pyramid.sh` treats `## Test layers` as `## Verification`. Writer `test` allowed. Caps count `test` with `atdd` per layer.
4. `check-pr-body.sh` accepts clone + declared gate or a test-runner command as Try it C.
5. `verify-change_run.sh` runs pyramid, gate, end gate, evidence dir only when it exists, body gates; `--dry-run` skips forge write.
6. `post-description.sh`: forge write failure → copy body to a fallback file, print apply instructions, `{posted:false,fallback:{path,instruction}}`, exit 4.
7. Skill, platter, kinds, write-plan, watch: one format; plan folder optional; capture only for UI kinds.
8. Fixture app repo + dry run of `verify-change_run.sh`. Public-AI tests stay green.

## Criteria

| Type | Location |
| --- | --- |
| spec | none |
| rfp | none |
| message | docs/plans/2026/12/2026-12-10_verify-app-repos.md |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| C-1 | Plan and verify share one pyramid format | pyramid | this task |
| C-2 | Gate from repo declaration, then Public-AI default | declare | this task |
| C-3 | Plan folder optional; verify does not invent it | proof | this task |
| C-4 | Try it accepts a declared test command | proof | this task |
| C-5 | Forge write fallback: file + caller instruction, no silent failure | proof | this task |
| C-6 | Merge-policy path from declaration | declare | this task |
| C-7 | Evidence kinds follow change type; no UI capture for logic | watch-docs | this task |
| C-8 | Watch quality gate handles local and dispatch CI | watch-docs | this task |
| C-9 | Verify runs a declared end gate | declare | this task |
| C-10 | Fixture dry run of an app-repo shape without invented files | fixture | this task |
| C-11 | Public-AI-shaped repos still pass | fixture | this task |
| C-12 | lint-docs, privacy --strict, copies, links, catalog, `repo/run-all.sh --changed origin/main` | this PR Build | this task |

## Risks

- Plans that used a different Test layers table (not Layer/Cases/AC/Observable/Writer) still fail until they match the one format
- A missing `.ai/verify.json` in an app repo falls back to `repo/run-all.sh --changed {base}`, which that repo does not have

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| api | happy | C-1 | `check-pyramid.sh` exits 0 on a plan whose heading is `## Test layers` and whose writer is `test` | atdd |
| api | happy | C-2, C-9 | `verify-change_run.sh --dry-run` on the fixture runs `npm run verify` then the end gate | atdd |
| api | happy | C-4 | `check-pr-body.sh` exits 0 on clone + `npm run verify` | atdd |
| api | critical | C-5 | `post-description.sh` with a failing forge CLI writes a fallback file and exits 4 | atdd |
| api | happy | C-6 | `merge-policy.sh` in a repo with `.ai/verify.json` `merge_policy` reads that file | atdd |
| api | common | C-10 | fixture dry run JSON has pyramid, gate, end_gate ok and no evidence-dir step | atdd |

## Out of scope

- Merging or depending on PR #96
- Authoring plan-folder recipes from verify
- Changing `gh` itself from read-only
- App-repo CI workflow files
