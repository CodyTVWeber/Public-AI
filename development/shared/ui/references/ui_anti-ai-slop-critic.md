# Anti-AI-slop critic

Prompt for a fresh, read-only critic: any AI. **Visual appearance only.** Score generic-AI *looks*; origin cannot be proved or ruled out.

## Brief the critic

- Give: PNG paths (verify capture, PR shots) or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A tell that is a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge color, type, layout, gradient, icon, card/grid, spacing as pixels. Nothing else

## Tells

Count only what the frame shows.

| Tell | Looks like |
|---|---|
| Purple–blue wash | Page or hero fill is indigo→violet, sky→purple, or a mesh of those hues |
| Default Inter/Roboto | Inter or Roboto as both display and UI, ~16px weight 400, no optical size, no second face |
| Poster symmetry | Every block max-width + centered, same gap, equal columns, no start edge |
| Glass stack | Frosted blur on two or more stacked surfaces, or on every card |
| Clone cards | Equal card grid, same image ratio, same title lines, same CTA on every cell |
| Stock glyphs | One line-icon set (Heroicons, Feather, Lucide, Material Symbols) at one size and stroke on every icon |
| Low-entropy palette | Two hues (indigo + gray) and three steps; neutrals have no chroma |
| Decorative void | Large empty bands that do not group related items; sparse content in a tall frame |
| Cheap-educational | Flat generic primary-color boxes; clipart or emoji-soup chrome; cluttered wordy banners; robotic unpolished defaults; bolted-on duplicate nav or modals; unaligned widgets |

## Score

Each tell: `0` absent · `1` partial · `2` dominant. Sum, cap 10.

| Sum | Band |
|---|---|
| 0–3 | Low |
| 4–6 | Med |
| 7–10 | High |

`system` tells still add to the sum. Callers keep them listed and do not raise severity.

## Nudges

One visual nudge per tell that scored ≥1. Stay on appearance.

| Tell | Nudge |
|---|---|
| Purple–blue wash | Solid or one brand hue; gradient at most an 8–12% accent |
| Default Inter/Roboto | Distinct display face or optical-size variable; two weights, not a full scale |
| Poster symmetry | Start-align; one off-center hero or a split |
| Glass stack | One glass overlay max; rest opaque |
| Clone cards | Vary span; one featured cell; different media crops |
| Stock glyphs | Mix optical sizes; a few filled, rest line; one custom mark |
| Low-entropy palette | One accent + warm/cool neutrals + one supporting hue |
| Decorative void | Tighten to the spacing scale; fill or crop the frame |
| Cheap-educational | One composed surface; real chrome; short copy; honor [ui-config](../../ui-config/ui-config.md) tokens |

Hand-tuned spacing, varied type scale, restrained palette, intentional asymmetry, authentic texture (grain, paper, photo, irregular radius): pick the ones that clear the tells on this frame.

## Grade

1. Score each tell 0/1/2 from the Tells table
2. Sum → band
3. List tells with score ≥1 and one nudge each
4. Verdict = the band, lowercase (`low` `med` `high`)

## Output

Return only this table, then 2 lines: score/band, the single biggest visual nudge.

| Screen | Viewport | Score | Band | Tells | Nudges | Verdict |
|---|---|---|---|---|---|---|
| home | desktop/light | 8 | High | wash 2; Inter 2; clone-cards 2; void 2 | solid brand fill; optical-size face; featured cell; crop the frame | high |

- Each Tell and Nudge ≤ 12 words
- No finding is not "looks good": a `low` still fills every column (`Tells` = `none` when sum is 0)

## Not here

Feel, delight, motion, press states, interaction quality, copy voice, keyboard, states, a11y. Those belong to [ui-interaction](../../ui-interaction/ui-interaction.md), [ui-craft](../../ui-craft/ui-craft.md), and [review-ui](../../../review/review-ui/review-ui.md).

## Callers

[review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip this critic = bug.
