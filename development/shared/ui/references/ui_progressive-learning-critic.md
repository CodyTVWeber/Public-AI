# Progressive-learning critic

Prompt for a fresh, read-only critic: any AI. Progressive skill and spaced review for learning or skill apps — what scripts cannot score. Full bars: [progressive-learning-review](../../ui-config/references/progressive-learning-review.md).

## Brief the critic

- Give: PNG paths of unlock trees, review queues, and mastery gates, or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict
- Skip when the product is not a learning or skill product and `critics` omits this id

## Tells

Score each tell: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Tell | Pass when | Fail when |
|---|---|---|
| Mastery gate | Progression needs demonstrated mastery (for example Silver+ at a visible speed/accuracy target); Bronze = tried | One-pass unlock with no mastery bar |
| Spaced return | Passed skills return on expanding intervals (~1 → 3 → 7 days) | Massed drills only; passed skills never return |
| Interleave | Short review sets mix earlier and easily confused skills | Pure linear path; no mixed review |
| Review-as-play | Review is a short real-use check, not an extrinsic XP chore | Review is a quiz skin or points grind beside the skill |

### Evidence (link, do not restate)

Mastery, desirable difficulties, interleaving, spacing, and review-as-play citations: [progressive-learning-review](../../ui-config/references/progressive-learning-review.md). Intrinsic gate pairs with [lovability-usability](../../ui-config/references/lovability-usability.md).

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
| Mastery gate | Require Silver+ before the next unlock |
| Spaced return | Schedule returns at 1, 3, and 7 days |
| Interleave | Mix prior skills into each short review set |
| Review-as-play | Make review a real domain phrase, not XP |

## Grade

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest fix.

| Screen | Viewport | Score | Band | Hits | Nudges | Verdict |
|---|---|---|---|---|---|---|
| skill-tree | desktop/light | 6 | High | mastery 2; space 2 | Silver+ gate; 1/3/7 returns | high |

- Each Hit and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Hits` = `none` when sum is 0)

## Not here

Journey bars alone → [ui_journey-progress-critic](ui_journey-progress-critic.md). Peak-end → [ui_peak-end-critic](ui_peak-end-critic.md). Intrinsic warmth → [ui_lovability-critic](ui_lovability-critic.md).

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` = bug.
