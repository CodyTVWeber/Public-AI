---
name: ui-lovability
description: Umbrella for composable UI lovability critics — warmth/intrinsic gate, motion, journey progress, peak-end, audio craft, progressive learning, and user guidance. Use when shipping or reviewing delight, onboarding, endings, or skill loops; invoke /ui-lovability.
argument-hint: "[screen, flow, or capture dir]"
---

# Lovability

Run the critics the app opted into via [ui-config](../ui-config/ui-config.md) `critics`. Bars stay in their source files — link, do not restate.

## Critics

| Id | Critic |
|---|---|
| `lovability` | [ui_lovability-critic](../ui/references/ui_lovability-critic.md) |
| `motion` | [ui_motion-critic](../ui/references/ui_motion-critic.md) |
| `journey-progress` | [ui_journey-progress-critic](../ui/references/ui_journey-progress-critic.md) |
| `peak-end` | [ui_peak-end-critic](../ui/references/ui_peak-end-critic.md) |
| `audio-craft` | [ui_audio-craft-critic](../ui/references/ui_audio-craft-critic.md) |
| `progressive-learning` | [ui_progressive-learning-critic](../ui/references/ui_progressive-learning-critic.md) |
| `user-guidance` | [ui_user-guidance-critic](../ui/references/ui_user-guidance-critic.md) |

Also: `era` · `anti-ai-slop` (default when `critics` is absent).

## Bars

- [lovability-usability](../ui-config/references/lovability-usability.md) — intrinsic-integration gate
- [progressive-learning-review](../ui-config/references/progressive-learning-review.md) — mastery, interleave, space, review-as-play
- [ui-craft](../ui-craft/ui-craft.md) Motion — duration budget and celebration intents

## Callers

[ui-config](../ui-config/ui-config.md) pre-ship · [verify-ui](../../build/verify-ui/verify-ui.md) · [review-ui](../../review/review-ui/review-ui.md)
