# Peak-end critic

Prompt for a fresh, read-only critic: any AI. Tiered completion celebrations and clean endings — what scripts cannot score.

## Brief the critic

- Give: PNG paths and interaction video of step/lesson/unit endings, or, at review with no capture, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Micro-rejoice | Crisp warm rejoice + progress fill on each step or lesson | Passing a step feels flat; no peak at all |
| Milestone pause | Large celebration + explicit stop-or-continue on units or major milestones | Unit pass with no stop/continue pause |
| Clean ending | Flow ends on a scrollable, composed close | Gray flat dead end or unscrollable clipped screen |
| Tiering | Celebration scale matches the win size | Confetti inflation — fireworks on every click |

### Evidence (concise)

Peak-End Rule: Kahneman, Fredrickson, Schreiber & Redelmeier (1993, *Psychological Science* 4(6):401–405) — memory weights emotional peak and ending over average duration. Celebration motion intents: [ui-craft](../../ui-craft/ui-craft.md) Motion.

## Score

| Sum | Band |
|---|---|
| 0–2 | Low |
| 3–5 | Med |
| 6–10 | High |

Any tell at `2` floors the band at Med. Two or more hard fails → High. `system` rows still add to the sum; callers keep them listed and do not raise severity.

## Nudges

One fix per tell that scored ≥1.

| Tell | Nudge |
|---|---|
| Micro-rejoice | Soft color wash + bar fill on each step |
| Milestone pause | Big celebrate once; then Stop or Continue |
| Clean ending | Composed end screen; fully scrollable |
| Tiering | Reserve fireworks for unit wins only |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| lesson-end | desktop/light | 6 | High | tiering 2; pause 2 | cut per-click confetti; add Continue | high |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Motion budget → [ui_motion-critic](ui_motion-critic.md). Progress chrome → [ui_journey-progress-critic](ui_journey-progress-critic.md). Intrinsic gate → [ui_lovability-critic](ui_lovability-critic.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` = bug.
