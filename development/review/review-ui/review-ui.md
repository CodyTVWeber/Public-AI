---
name: review-ui
description: Review a UI diff: fidelity to the agreed design, accessibility, states, and config-selected UI critics (default era + anti-ai-slop). Use when review's stages.sh turns it on (UI files), or alone for "review the UI".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-ui

One stage of [review](../review/review.md). Findings: format per [review](../review/review.md) (severity bug · suggestion · nit, stage id, `file:line`, description, fix). Read-only. Never edit code.

## Check

- Pixel authority only for frames the plan's Design source of truth marks `exact` ([figma-fidelity](../../shared/ui/references/figma-fidelity.md)). Matching a `partial` or `reference` frame beyond agreed parts = finding
- Keyboard reachability, focus order and visibility, labels, roles, alt text, contrast
- Empty, loading, error, long-text, narrow-screen states exist
- UI diff and the plan has no **Design** section ([ui-design](../../plan/ui-design/ui-design.md)) = suggestion
- Copy and tokens from the plan's design system, not literals. A path-scoped design-system rule present: each hard rule it bans in the diff = bug
- Typography: weights and styles come from the design system's docs and tokens named in the UI lists; flag any value not from them
- Making bar for the same diff: [ui-interaction](../../shared/ui-interaction/ui-interaction.md), [ui-craft](../../shared/ui-craft/ui-craft.md), and the [cheat sheet](../../shared/ui/references/interface-cheatsheet.md). A miss is a suggestion unless it blocks the job or fails a check above. Generic `button` overrides, hero `slice`, a font CDN, grey on a colored fill: flag them
- Required critics = resolved [ui-config](../../shared/ui-config/ui-config.md) `critics` (default [era](../../shared/ui/references/ui_era-critic.md) + [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md); optional lovability, motion, journey-progress, peak-end, audio-craft, progressive-learning, user-guidance — see [ui-lovability](../../shared/ui-lovability/ui-lovability.md)) on PNGs if present, else the UI diff. Skip any listed = bug. Map: skip = bug; `clunky` or critic `high` = suggestion; critic `med` = nit; `system` listed, not raised
- Interactions that move or animate have a video in the description (the verify phase puts it there)

## Not here

Backend behavior behind the screen → review-logic.
