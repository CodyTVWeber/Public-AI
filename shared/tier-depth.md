# Tier depth

One depth for every pipeline stage. Signal: [classify-tier](../repo/ai-risk/scripts/classify-tier.sh) plus [fast-track](fast-track.md) eligibility. Helper: `repo/ai-risk/scripts/tier-depth.sh`. Never invent a second classifier.

| Depth | Means |
|---|---|
| fast | Fast-track eligible |
| low | Risk low, not fast-track |
| medium | Risk medium ([risk-tiers](../repo/ai-risk/rules/risk-tiers.md)) |
| high | Risk high |

Model pick tiers (`smart` / `standard` / `fast`) stay [pick-model](pick-model.md). Intake admit tiers stay push → pull → parse → AI. Contract hard/soft stay contract-pipeline.

## Always on

Every depth: deterministic hooks and CI (lint, tests, privacy, size, build) and post-merge monitor (failure or degraded/unknown → intake signal; no auto-revert). Only AI and human evidence scale.

## Stage depth

| Stage | fast | low | medium | high |
|---|---|---|---|---|
| intake | admit + validate | same | same | same |
| request | skip (no new request) | thin draft + Testing Strategy | full triage/create | full + UI states + rollback/ops leaves |
| align | skip | light; assess may skip ceremony | full align | full + ADRs + graceful split intent |
| plan | skip | short plan, one slice | slices + pyramid; graceful when a split exists | graceful expand/migrate/contract; monitoring; criteria |
| implement | implement → scripts/CI | TDD as needed; light proof | full roles; UI before/after | full + recoverable bubble; merge only per policy |
| review | skip multi-critic | `stages.sh` only; often inline | active stages | stages + subagents when large; data/security/infra on |
| verify | gate + copy/docs proof | gate + lite UI evidence | full platter; recoverable evidence | full + backup evidence check |
| ship | observe if merged | read-only observe | expect recoverable backup on PR | same; fail closed if backup missing |
| watch | skip | optional/short | full loop | full; report every fix/integrate round |

Chain skips for `fast` match [fast-track](fast-track.md). Medium/high verify and ship follow [recoverable-change](recoverable-change.md). High plan splits and declared code-contract low follow [graceful-change](graceful-change.md#contract).

## UI evidence

Composes with profile `ui_verify` (`none` \| `lite` \| `full`): take the stricter of profile floor and depth, unless the user overrides. Detail: [verify-ui](../development/build/verify-ui/verify-ui.md). Design-system compose and label-driven journey checks: [ui](../development/shared/ui/ui.md), [ui-design](../development/plan/ui-design/ui-design.md).

| Depth | Stills | Video | Critics |
|---|---|---|---|
| fast | one after screenshot for copy/wording; none for docs-only | none | none |
| low | ≤ lite (desktop + mobile when UI); copy-only stays one after | none unless behavior | none |
| medium | before/after + viewports per profile | when click, type, motion, or sequence | per profile |
| high | full captures, schemes, viewports | required for behavior; walkthrough when profile `full` | full resolved critics |

## Resolve

`repo/ai-risk/scripts/tier-depth.sh [base-ref]` (or `--files …`) prints JSON `{depth,tier,changePath,eligible,…}` then `Depth: fast|low|medium|high`. Record depth beside `Change-Path` when useful.
