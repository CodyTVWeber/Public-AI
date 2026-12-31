# UI skills

Screens a person can finish, that look considered. Shared: plan, build, and review load them.

| Skill | Does |
|---|---|
| [ui](ui.md) | Order of work, the screen note, sources |
| [ui-interaction](../ui-interaction/ui-interaction.md) | Job, action, feedback, errors, states, access |
| [ui-craft](../ui-craft/ui-craft.md) | Hierarchy, space, type, color, motion |
| [ui-config](../ui-config/ui-config.md) | Per-app `.ai/ui/config.json` + pre-ship quality gate |
| [ui-lovability](../ui-lovability/ui-lovability.md) | Umbrella for composable lovability critics |

[ui-design](../../plan/ui-design/ui-design.md) picks the design system and fidelity upstream. [write-plan](../../plan/write-plan/write-plan.md) names the job and the states. [implement](../../build/implement/implement.md) builds to this bar. [review-ui](../../review/review-ui/review-ui.md) checks the diff.

## Install

Class `support`: `setup-repo` links them with the default `core` set. By hand:

```bash
ln -sfn <path-to-this-repo>/development/shared/ui ~/.agents/skills/ui
ln -sfn <path-to-this-repo>/development/shared/ui-interaction ~/.agents/skills/ui-interaction
ln -sfn <path-to-this-repo>/development/shared/ui-craft ~/.agents/skills/ui-craft
ln -sfn <path-to-this-repo>/development/shared/ui-config ~/.agents/skills/ui-config
ln -sfn <path-to-this-repo>/development/shared/ui-lovability ~/.agents/skills/ui-lovability
```

## Invoke

- `/ui`
- `/ui-lovability`
- "Make this screen beautiful"
- "This flow is hard to use"

## Files

| File | Role |
|---|---|
| `ui.md` (`SKILL.md` links to it) | Agent instructions |
| `../ui-interaction/ui-interaction.md` | Interaction bar |
| `../ui-craft/ui-craft.md` | Craft and motion bar |
| `../ui-config/ui-config.md` | Per-app config schema, nearest-ancestor resolve, pre-ship gate |
| `../ui-config/scripts/check-ui-config.mjs` | Validates nearest or explicit `.ai/ui/config.json` |
| `../ui-config/references/lovability-usability.md` | Intrinsic integration: warmth without decorative distraction |
| `../ui-config/references/progressive-learning-review.md` | Mastery gating, interleaved review, spaced intervals, review-as-play |
| `../ui-lovability/ui-lovability.md` | Umbrella skill for composable lovability critics |
| `references/ui-lists.md` | Branding and design-system lists: schema, resolution |
| `references/figma-fidelity.md` | Design frame check and authority levels |
| `references/interface-cheatsheet.md` | Surface, motion, type, color, CSS pitfalls, copy details |
| `references/ui_critic-rules.md` | Shared critic stance, scoring, grade, output, callers |
| `references/ui_era-critic.md` | Read-only era critic: 1980s–2020s markers, clunky vs 2020s, grade table |
| `references/ui_anti-ai-slop-critic.md` | Read-only visual slop critic: tells, 0–10 + band, nudges |
| `references/ui_lovability-critic.md` | Warmth + intrinsic-integration gate |
| `references/ui_motion-critic.md` | Purposeful micro-animations and timing |
| `references/ui_journey-progress-critic.md` | Visible journey, determinate bars, endowed start |
| `references/ui_peak-end-critic.md` | Tiered celebrations and clean endings |
| `references/ui_audio-craft-critic.md` | Sonic polish for apps with sound |
| `references/ui_progressive-learning-critic.md` | Mastery gating, spacing, interleave, review-as-play |
| `references/ui_user-guidance-critic.md` | Value-first guidance, one next step, right-time cues, device fit |
| `scripts/check-ui-lists.mjs` | Validates `.ai/ui/` lists |
| `scripts/ui-capture.mjs` | Renders URLs per viewport and scheme: PNGs plus findings JSON ([verify-ui](../../build/verify-ui/verify-ui.md), [monitor-ui](../../ship/monitor-ui/monitor-ui.md)) |
| `scripts/ui-diff.mjs` | Two PNGs → changed ratio, verdict, diff PNG |
