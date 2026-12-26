# Journey-progress critic

Prompt for a fresh, read-only critic: any AI. Visible journey and progress — what scripts cannot score.

Determinate bars, milestone states, and endowed start apply to any multi-step UI (wizards, setup, forms, checklists, dashboards, onboarding, learning maps) on mobile and desktop. Map-over-menu and per-lesson art apply only to journey or map surfaces; score `0` with `n/a` elsewhere.

## Brief the critic

- Give: PNG paths (verify capture, PR shots) of progress chrome and milestones, or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Determinate bar | Progress is proportional and closes to full; visible fill width above 0% and not clipped at `390×844`; clean rounded end at low % with no pill artifact; label never overlaps bar; track uses `overflow: hidden` and fill can shrink (`flex-shrink`) | Progress hidden, indeterminate forever, or bar never closes; zero-width or clipped fill; pill artifact at low %; label overlap at `390 px` |
| Milestone states | Done / active / locked are unmistakable; completed nodes carry a clear background color shift (for example green) plus a bold, clearly sized completion check badge | Unit or step completion is ambiguous; completed nodes lack a color shift or a readable check badge |
| Endowed start | Quick credited first win (for example Unit 0) | User faces a long empty track with no early credit |
| Map over menu | Scenic winding map: compact top HUD, continuous curved trail, rich unit-themed generated transparent PNG roadside scenery and landmarks that reflect where the user is on the journey, nodes near the top | Stacked menu cards or settings-list progress; flat or crude SVG signposts, flags, or landmarks |
| Per-lesson art | Each lesson step has its own distinct generated transparent PNG for that lesson's skill or topic; circular map-node PNGs fill ~65–75% of the node diameter | Generic SVG badges, repeated icons, or shared art across unrelated lessons; tiny ~30% icons lost in empty circles |

### Evidence (concise)

Goal-Gradient Effect: Kivetz, Urminsky & Zheng (2006) — proportional distance shrinking pulls completion. Endowed Progress Effect: Nunes & Drèze (2006) — 34% vs 19% completion for identical remaining work after a credited start.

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
| Determinate bar | Fill visible at 390; no clip, pill, or label overlap |
| Milestone states | Distinct done/active/locked; completed = color shift + check badge |
| Endowed start | Credit a Unit-0 first win on the track |
| Map over menu | Curved trail; compact HUD; PNG roadside scenery/landmarks; top-start nodes |
| Per-lesson art | One unique transparent PNG per lesson; node fill ~65–75% |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| path | desktop/light | 4 | Med | determinate 2; endowed 1 | close the bar; credit Unit 0 | med |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Peak-end celebrations → [ui_peak-end-critic](ui_peak-end-critic.md). Spaced mastery → [ui_progressive-learning-critic](ui_progressive-learning-critic.md). Intrinsic gate / mascot medium / natural gaze → [ui_lovability-critic](ui_lovability-critic.md). Guidance / onboarding flow → [ui_user-guidance-critic](ui_user-guidance-critic.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` = bug.
