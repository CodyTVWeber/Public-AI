# UI critic rules

Shared rules for every `ui_*-critic.md`. Each critic keeps tells, nudges, evidence, and Not here; link here for the rest.

## Stance

- Read and report only. Never edit product files. Cite screen, viewport, scheme (and cue when the critic asks)
- A tell (or look) that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame and flow show. Code is a lead, not a verdict — unless the critic names a narrower pixel scope

## Scoring (tell critics)

Default tell scale: `0` clear · `1` soft miss · `2` hard fail. Sum, cap 10.

| Sum | Band |
|---|---|
| 0–2 | Low |
| 3–5 | Med |
| 6–10 | High |

Any tell at `2` floors the band at Med. Two or more hard fails → High. `system` rows still add to the sum; callers keep them listed and do not raise severity.

[ui_anti-ai-slop-critic](ui_anti-ai-slop-critic.md) and [ui_era-critic](ui_era-critic.md) keep their own scales.

## Grade (tell critics)

1. Score each tell 0/1/2
2. Sum → band (apply hard-fail floor rules)
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

One fix per tell that scored ≥1.

## Output

Return only the critic's table, then 2 lines: score/band (or era primary), the single biggest fix.

- Each Hit / Tell / Nudge cell ≤ 12 words (or ≤ 12 words per era flag)
- No finding is not "looks good": a `low` (or era `pass`) still fills every column (`Hits` / `Tells` / `Clunky` = `none` when empty)

## Callers

[ui-lovability](../../ui-lovability/ui-lovability.md) · [ui-config](../../ui-config/ui-config.md) `critics` · [review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip when listed in `critics` (or default set) = bug.
