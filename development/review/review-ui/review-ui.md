---
name: review-ui
description: Review a UI diff: fidelity to the agreed design, accessibility, states, and config-selected UI critics (default era + anti-ai-slop). Use when review's stages.sh turns it on (UI files), or alone for "review the UI".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-ui

Findings format: [review](../review/review.md). Read-only. Never edit code.

## Check

- Floor: [ui](../../shared/ui/ui.md) / [ui-design](../../plan/ui-design/ui-design.md) — pages use design-system parts and tokens only; a one-off block or raw color outside the system = bug
- Pixel authority only for frames the plan's Design source of truth marks `exact` ([figma-fidelity](../../shared/ui/references/figma-fidelity.md)). Matching a `partial` or `reference` frame beyond agreed parts = finding
- Keyboard reachability, focus order and visibility, labels, roles, alt text, contrast
- Empty, loading, error, long-text, narrow-screen states exist
- Usability: known records use a searchable picker (never free text); errors say what is wrong and how to fix; client and server validate
- UI diff and the plan has no **Design** section ([ui-design](../../plan/ui-design/ui-design.md)) = suggestion
- Copy and tokens from the plan's design system, not literals. A path-scoped design-system rule present: each hard rule it bans in the diff = bug
- Typography: weights and styles come from the design system's docs and tokens named in the UI lists; flag any value not from them
- Making bar for the same diff: [ui-interaction](../../shared/ui-interaction/ui-interaction.md), [ui-craft](../../shared/ui-craft/ui-craft.md), and the [cheat sheet](../../shared/ui/references/interface-cheatsheet.md). A miss is a suggestion unless it blocks the job or fails a check above. Generic `button` overrides, hero `slice`, a font CDN, grey on a colored fill: flag them
- Required critics = resolved [ui-config](../../shared/ui-config/ui-config.md) `critics` (default [era](../../shared/ui/references/ui_era-critic.md) + [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md); optional lovability, motion, journey-progress, peak-end, audio-craft, progressive-learning, user-guidance — see [ui-lovability](../../shared/ui-lovability/ui-lovability.md)) on PNGs if present, else the UI diff. Skip any listed = bug. Map: skip = bug; `clunky` or critic `high` = suggestion; critic `med` = nit; `system` listed, not raised
- Interactions that move or animate have a video in the description (the verify phase puts it there)
- Journey-check evidence on the PR (visible labels/roles, screenshots/video, bad-input tries) matches [tier-depth](../../../shared/tier-depth.md); missing when depth requires it = bug
- Match rendered original ([match-legacy-ui](../../plan/ui-design/references/match-legacy-ui.md)): crawl parity on structure/nav/labels/errors; muted-on-dark contrast; focus/labels/required; empty/loading/error; header wrap at narrow; chrome-only restyle; both logins; required markers hidden only where original login lacks them. Treating placeholder nav, role switcher, or audit-only actions as product = finding

## Not here

Backend behavior behind the screen → review-logic.
