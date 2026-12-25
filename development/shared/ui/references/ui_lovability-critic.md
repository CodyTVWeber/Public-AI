# Lovability critic

Prompt for a fresh, read-only critic: any AI. Progress, motion, peak-end, sound, and intrinsic warmth — what scripts cannot score. Bars live elsewhere; this grades the frame and flow.

## Brief the critic

- Give: PNG paths (verify capture, PR shots), interaction video when motion or celebration is in scope, or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict

## Pillars

Score each pillar: `0` clear · `1` soft miss · `2` hard fail (Fail when). Sum, cap 10.

| Pillar | Pass when | Fail when |
|---|---|---|
| Journey & progress | Determinate bars; done / active / locked milestones unmistakable; a quick credited first win (endowed start) | Progress hidden; unit done ambiguous; bars never close |
| Micro-motion | Every motion signals state, causality, or progress; timings in the [ui-craft](../../ui-craft/ui-craft.md) Motion budget; enter slightly longer than exit; `transform`/`opacity` only; honor `prefers-reduced-motion` | Dead/flat press (no tactile response); sluggish (>500 ms); decorate active focus |
| Peak-end | Tiered: warm rejoice + bar fill on each step; large celebration + explicit stop-or-continue on major milestones; flow ends on a clean, scrollable close | Confetti inflation (fireworks on every click); lesson/unit pass flat with no stop/continue; gray/clipped dead end |
| Sonic (if audio) | Short natural earcons; hard-stop on phase change; no unsolicited robotic TTS | Harsh synthetic beeps as the only cue; audio bleeds across phases; TTS without ask |
| Intrinsic gate | Warmth rides on the core task; [lovability-usability](../../ui-config/references/lovability-usability.md) + [progressive-learning-review](../../ui-config/references/progressive-learning-review.md) bars hold | User can enjoy the lovability/animation while ignoring the core task/lesson |

### Evidence (concise; do not restate linked bars)

| Pillar | Anchor |
|---|---|
| Journey & progress | Goal-Gradient (Kivetz, Urminsky & Zheng 2006); Endowed Progress (Nunes & Drèze 2006: 34% vs 19% completion for identical remaining work) |
| Micro-motion | [NN/G Animation Duration](https://www.nngroup.com/articles/animation-duration/) (100–150 ms press; 200–300 ms panel; >500 ms sluggish); budget table stays in [ui-craft](../../ui-craft/ui-craft.md) |
| Peak-end | Peak-End Rule (Kahneman, Fredrickson, Schreiber & Redelmeier 1993, *Psychological Science* 4(6):401–405) |
| Sonic | Crafted earcons cut perceived workload (−8.0%), frustration (−15.9%), annoyance (−14.3%) vs harsh beeps (ECCE 2024, [10.1145/3673805.3673822](https://doi.org/10.1145/3673805.3673822)); short structured gestures across timbre/rhythm/accent (ICMI 2026, [10.1145/3776574.3831115](https://doi.org/10.1145/3776574.3831115)) |
| Intrinsic gate | Citations and gate text: [lovability-usability](../../ui-config/references/lovability-usability.md); mastery/review bars: [progressive-learning-review](../../ui-config/references/progressive-learning-review.md) |

## Score

| Sum | Band |
|---|---|
| 0–2 | Low |
| 3–5 | Med |
| 6–10 | High |

Any pillar at `2` (hard fail) floors the band at Med. Two or more hard fails → High. `system` rows still add to the sum; callers keep them listed and do not raise severity.

## Nudges

One fix per pillar that scored ≥1.

| Pillar | Nudge |
|---|---|
| Journey & progress | Determinate bar; distinct done/active/locked; credit a Unit-0 first win |
| Micro-motion | Press 100–150 ms; panels 200–300 ms; meaning-only; honor reduced motion |
| Peak-end | Small rejoice per step; big celebrate + stop/continue on units; no dead end |
| Sonic | Natural short earcon; hard-stop on phase change; mute unsolicited TTS |
| Intrinsic gate | Cut fun that works while ignoring the lesson; keep reward inside the task |

## Grade

1. Score each pillar 0/1/2 from the Pillars table
2. Sum → band (apply hard-fail floor rules)
3. List pillars with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| lesson-end | desktop/light | 6 | High | peak-end 2; intrinsic 2; journey 1 | stop/continue on unit; cut sidebar mascot; close the bar | high |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Visual AI-slop tells → [ui_anti-ai-slop-critic](ui_anti-ai-slop-critic.md). Decade chrome → [ui_era-critic](ui_era-critic.md). Full motion token table → [ui-craft](../../ui-craft/ui-craft.md). Intrinsic-integration citations and progressive-review schedules → [lovability-usability](../../ui-config/references/lovability-usability.md), [progressive-learning-review](../../ui-config/references/progressive-learning-review.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip this critic = bug.
