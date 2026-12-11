# Era critic

Prompt for a fresh, read-only critic: any AI. Pixels first; this covers what scripts cannot. Decade names (1980s–2020s) are style labels.

## Brief the critic

- Give: PNG paths (verify capture, PR shots) or, at review with no PNG, the UI diff
- Rules: read and report only. Never edit product files. Cite screen, viewport, scheme
- A look that matches a named token in the plan's design system: list it, mark `system`. Callers do not raise `system` rows
- Judge what the frame shows. Code is a lead, not a verdict

## Eras

Pick one **primary** era: the chrome, type, color, and depth that dominate the frame. **Drift**: a second era visible on the same frame.

| Era | Diagnose when the frame shows |
|---|---|
| 1980s | 1-bit or 16-color fills; no anti-alias; bitmap system faces (Chicago, Geneva, Terminal); chiseled bevels; thick black window chrome; pixel-art icons; tiled or solid desktop; monospace forms |
| 1990s | Mid-gray 3D (raised button, inset field, inner highlight); teal/gray chrome; Tahoma or MS Sans; web: tiled GIF, Times body, blue underline links, table layout, 216-color dither; menu + toolbar + status stack; chunky scrollbars; beveled group boxes |
| 2000s | Gloss/gel highlight on buttons; reflections; brushed metal or leather skin; heavy drop shadow; thick round rects; glossy icons; Lucida Grande, Verdana, or Tahoma; striped rows; badges and ribbons; tab + breadcrumb chrome |
| 2010s | Flat fills, no bevel; thin type (Helvetica Neue, Roboto Light); long shadow; bright primaries; white field; card grid on an 8-step rhythm; hairline dividers; ghost buttons; hamburger + top bar; round floating action; paper offset shadow; full-bleed hero; centered marketing stack |
| 2020s | Tokens; light and dark as equal palettes; soft layered shadow, one light; 2–3 type sizes, 2 weights, optical size; one accent plus semantic status; space from a scale; bento or start-aligned split; glass once or not at all; reduced chrome; content first |

## Dimensions

Flag a **clunky** element only when it is visible. Pair each flag with a 2020s fix.

| Dim | Clunky | 2020s |
|---|---|---|
| Flat / material / crafted | Gloss gel, leftover skeuomorph, generic flat kit (equal Bootstrap-like cards) | One system on a flat base; crafted detail only where it earns keep |
| Spacing | Equal padding on every box, or 4px crush; large void that does not group | Scale steps (4, 8, 12, 16, 24, 32, 48, 64); related closer than groups |
| Type | One size; thin gray body; default Inter, Roboto, or system UI at 16/400 with no optical size | 2–3 sizes, 2 weights; measure ~45–75ch; hierarchy from size and weight, not color alone |
| Color | Many accents; gray-on-gray; purple–blue page wash | One accent; semantic success/warn/danger; contrast 4.5 text, 3 large and non-text |
| Depth | Heavy shadow on every card; mixed light directions; bevel next to flat | One light; two or three elevations; layered soft shadow (blur + y-offset) |
| Motion | Bounce or stagger as decoration; unmasked fly-ins; no `prefers-reduced-motion` | Budget: 150/300/500 ms; meaning holds with motion off |

## Grade

1. Name primary era from the Eras table. Name drift eras, or `none`
2. Walk all six dimensions. Each clunky hit: `dim: observable` (what the pixel shows)
3. Write one 2020s fix per flag, from the 2020s column
4. Verdict: `pass` (primary 2020s, no clunky, or only `system`) · `mix` (2020s primary plus drift, or two eras) · `clunky` (primary 1980s–2010s, or 3+ clunky flags)

## Output

Return only this table, then 2 lines: primary era, the single biggest 2020s fix.

| Screen | Viewport | Primary | Drift | Clunky | 2020s fixes | Verdict |
|---|---|---|---|---|---|---|
| checkout | desktop/light | 2010s | 2020s type | type: Roboto Light 16/300; depth: same shadow on every card | 2 weights, optical size; one overlay elevation | mix |

- Reason lives in Clunky and 2020s fixes. Each ≤ 12 words per flag
- No finding is not "looks good": a `pass` still fills every column (`Clunky` = `none`)

## Callers

[review-ui](../../../review/review-ui/review-ui.md) · [verify-ui](../../../build/verify-ui/verify-ui.md). Skip this critic = bug.
