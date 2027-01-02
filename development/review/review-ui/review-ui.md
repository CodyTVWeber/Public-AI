---
name: review-ui
description: Review a UI diff: fidelity to the agreed design, accessibility, states, and config-selected UI critics (default era + anti-ai-slop). Use when review's stages.sh turns it on (UI files), or alone for "review the UI".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-ui

Findings format: [review](../review/review.md). Read-only. Never edit code.

Floor: [ui](../../shared/ui/ui.md) principles 1–7 / [ui-design](../../plan/ui-design/ui-design.md).

## Check (by principle)

| # | Fail when |
|---|---|
| 1 | Internals the person cannot use reach the UI (database keys, code constants, raw timestamps, schema terms, stack traces, raw error payloads); or a shareable reference number exists but is hidden, not copyable, or not searchable/linkable |
| 2 | A known set is typed free-text instead of chosen |
| 3 | Empty, loading, error, success, narrow, or wide is missing |
| 4 | A control lacks an exact label, or focus / contrast fails |
| 5 | An error omits what went wrong or how to fix it, or arrives in a form the client cannot read |
| 6 | A one-off block or raw token lands outside the design system |
| 7 | Journey evidence (`run/journeys`; visible labels only; screenshots/video; bad input) is missing when [tier-depth](../../../shared/tier-depth.md) requires it |

Also:

- Pixel authority only for frames the plan marks `exact` ([figma-fidelity](../../shared/ui/references/figma-fidelity.md))
- UI diff with no plan **Design** section = suggestion ([ui-design](../../plan/ui-design/ui-design.md))
- Path-scoped design-system hard-rule ban in the diff = bug
- Making bar: [ui-interaction](../../shared/ui-interaction/ui-interaction.md), [ui-craft](../../shared/ui-craft/ui-craft.md), [cheat sheet](../../shared/ui/references/interface-cheatsheet.md) — miss is suggestion unless it blocks the job or fails a check above
- Required critics = resolved [ui-config](../../shared/ui-config/ui-config.md) `critics` (default [era](../../shared/ui/references/ui_era-critic.md) + [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md)). Skip any listed = bug
- Motion without video in the description = finding
- Matching a rendered original: [match-legacy-ui](../../plan/ui-design/references/match-legacy-ui.md) method; treating placeholders as product = finding

## Not here

Backend behavior behind the screen → review-logic.
