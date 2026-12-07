---
name: review-ui
description: Review a UI diff: fidelity to the agreed design, accessibility, and states. Use when review's stages.sh turns it on (UI files), or alone for "review the UI".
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
- Typography from the design system: font weights, sizes, and families come from its tokens or component props; never a raw weight (`bold`, `700`, `<b>`, `<strong>`) where it has weight tokens. Emphasis uses the weight the system names for it
- Making bar for the same diff: [ui-interaction](../../shared/ui-interaction/ui-interaction.md) and [ui-craft](../../shared/ui-craft/ui-craft.md). A miss is a suggestion unless it blocks the job or fails a check above
- Interactions that move or animate have a video in the description (the verify phase puts it there)

## Not here

Backend behavior behind the screen → review-logic.
