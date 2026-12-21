# Generic shipping and slice config

**Date:** 2026-12-17

**Branch:** cursor/generic-ship-slice-6775

**Status:** active

## Context

Kickoff scope is complete. Confirmed by the kickoff author. Request: kickoff.

`.mr-size` is the file the size gate already reads. Extend it. Dark page and dark endpoint are shipping rules in `shared/`. Operating rules that already exist stay in their owner file.

## Why this approach

A second root config file would split one policy. `.mr-size` already holds `risk:` and is on the root allowlist. `repo_type` and `risk_tolerance` are further lines in that file.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| isolation | Hidden page and hidden endpoint as shipping paths | docs, small | none | `shared/dark-page.md`, `shared/dark-endpoint.md` |
| slice-config | Repo type selects whether the line-count hard block fires | support and docs | none | `repo/setup-repo/assets/scripts/`, `shared/small-mrs.md` |
| operate | Missing operating sentences land in the owner file | docs, small | none | `shared/density.md`, `shared/delegate-work.md`, `shared/pick-model.md`, `repo/ai-risk/rules/merge-policy.md` |

## Concrete steps

### isolation

- Add the two rules and index them from `AGENTS.md`, `shared/README.md`, and `engineering/README.md`

### slice-config

- Read `.mr-size` in the size gate
- `standard` and a missing file keep the line budgets
- `documentation` and `risk-based` turn the hard block off
- Tests cover all three values and the missing file

### operate

- Output fields, raw collector handoff, cloud model speed, change-risk merge gate, default-branch push, external writes

## Risks

- `risk_tolerance` sets the unattended-merge ceiling. Absent means `low`

## Verification

No deployed runtime.

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| script | happy | AC-1 | A documentation repo over the app hard limit exits 0 and names the disabled hard block | test |
| script | happy | AC-2 | `standard`, and a missing config, over the app hard limit exit 1 | test |
| script | critical | AC-3 | A risk-based repo over the app hard limit exits 0 and says line count does not override | test |

## Monitoring plan

No runtime change: monitoring skipped.

## Out of scope

- A consumer checkout
- A second config filename
- A tracker issue
