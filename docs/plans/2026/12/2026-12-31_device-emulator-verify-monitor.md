# Plan: Device-emulator verify + monitor pattern

**Date:** 2026-12-31
**Branch:** `cursor/device-emulator-verify-monitor-ce34`
**Status:** Ready for implement
**Risk tier:** Low (docs only). Pack `.mr-size` `risk: none`.

## Context

Kickoff: add a generic "simulate the real device" verify + monitor pattern. Align: `docs/align/device-emulator/` (scratch, uncommitted). Complete cloud kickoff is the request (`Request: none`).

## Why this approach

One Current telegraphic reference under verify-change owns the pattern. Thin pointers from monitor, post-merge-monitor, and factory Current docs. Historical dated factory design stays immutable. No classifier/ratchet code.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| device-emulator-docs | Pattern doc + pointers (verify, monitor, factory) | ~120 docs | none | `development/build/verify-change/references/device-emulator.md`, `development/build/verify-change/verify-change.md`, `development/ship/monitor/monitor.md`, `development/ship/post-merge-monitor/SKILL.md`, `development/intake/factory/README.md`, optional `shared/pack-rules-index.md`, this plan |

## Concrete steps

1. Add `references/device-emulator.md`: where it fits (verify + synthetic monitor), build (sources, fidelity, regression, artifacts), factory `synthetic` reserved check, ratchet on device-integration paths. Words: `device`, `gateway/bridge` only.
2. Point from `verify-change.md` Change types or a short Device row.
3. Point from `monitor.md` (synthetic probe / test device identity) and `post-merge-monitor/SKILL.md`.
4. Factory README: reserved `synthetic` check value (doc only); note device-integration path may take a risk-raising restriction.
5. `pack-rules-index.md` one-line pointer only if routing needs it; skip AGENTS.md unless required.
6. Never edit `docs/2026-12-31-ai-factory-hourly-runner.md`.

## Monitoring plan

No runtime change: monitoring skipped.

## Criteria

| Type | Location |
| --- | --- |
| spec | docs/align/device-emulator/spec.md |
| rfp | none |
| message | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | Pattern doc states verify-change + post-merge/synthetic monitor fit | device-emulator-docs | spec |
| AC-2 | Emulator sources, fidelity checklist, regression rule, artifacts | device-emulator-docs | spec |
| AC-3 | Factory Current doc names reserved `synthetic` check (doc only) | device-emulator-docs | spec |
| AC-4 | Device-integration path may take a risk-raising restriction | device-emulator-docs | spec |
| AC-5 | Vendor-neutral wording; vendor-specificity check passes | device-emulator-docs | spec |
| AC-6 | Historical dated factory design doc untouched | device-emulator-docs | spec |

## Verification

No runtime change: pyramid skipped.

| Leaf | Observable | Writer |
| --- | --- | --- |
| docs lint | `shared/lint-docs.sh` on changed Current docs | test |
| vendor | `repo/check-vendor-specificity.sh` on changed files | test |
| gate | `repo/run-all.sh --changed origin/main` | test |

## Out of scope

- Emulator or gateway/bridge implementation
- Factory `synthetic` check code
- Classifier or ratchet code
- Vendor or device brand names
