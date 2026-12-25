# Motion critic

Prompt for a fresh, read-only critic: any AI. Purposeful micro-animations and timing — what scripts cannot score. Duration budget: [ui-craft](../../ui-craft/ui-craft.md) Motion.

## Brief the critic

- Give: PNG paths plus interaction video when motion is in scope, or, at review with no capture, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Meaning | Every motion signals state, causality, or progress | Motion decorates; no state change reads without it |
| Timing | Press/toggle 100–150 ms; panel/state 200–300 ms; enter slightly longer than exit | Sluggish (>500 ms); press feels dead or sticky |
| Properties | Animate `transform` / `opacity` only; honor `prefers-reduced-motion` | Layout thrash, blur/filter loops, or reduced-motion ignored |
| Focus calm | Active task stays still; flourish waits for outcome | Distracting motion during active focus or typing |
| Organic still | Organic art (mascots, animals, people, characters, illustrations) stays crisp and still; state via pose swaps. CSS motion stays on UI mechanics (press, progress fill, 100–300 ms state/panel) and rare subtle non-organic ambient (faint stars, brief sparkles) | CSS wobble, wiggle, bob, float, or rubber-band scale on organic-looking art |

### Evidence (link, do not restate)

[NN/G Animation Duration](https://www.nngroup.com/articles/animation-duration/). Token table and celebration intents stay in [ui-craft](../../ui-craft/ui-craft.md).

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
| Meaning | Tie motion to press, open, success, or undo only |
| Timing | Press 100–150 ms; panels 200–300 ms; drop >500 ms flourishes |
| Properties | `transform`/`opacity` only; collapse under reduced motion |
| Focus calm | Freeze chrome during input; celebrate after commit |
| Organic still | Still organic art; pose swaps; keep UI and ambient motion |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| settings | mobile/light | 4 | Med | timing 2; focus 1 | cut 600 ms sheet; still during toggle | med |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Intrinsic warmth → [ui_lovability-critic](ui_lovability-critic.md). Peak-end bursts → [ui_peak-end-critic](ui_peak-end-critic.md). Full craft hierarchy → [ui-craft](../../ui-craft/ui-craft.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` = bug.
