# Theme

One `:root` block at the top of [template.html](../template.html) holds the whole look. Rebrand there; component CSS reads tokens only. Values live in that block.

## Tokens

| Token | Meaning |
|---|---|
| `--ink` | Text on light slides |
| `--dim` | Secondary text. ≥ 4.5:1 on `--bg` |
| `--accent` | The one accent: goal, links, badges |
| `--accent-hi` | Accent on dark slides. Lighter than `--accent` |
| `--warm` | Fills and borders: today, human, highlight |
| `--warm-ink` | Warm as text on light. ≥ 4.5:1 on white |
| `--bad` | Risk, negative |
| `--panel`, `--line` | Card fill and border (dark slides override) |
| `--bg` | Light slide gradient end |
| `--deep`, `--deep-2` | Dark, hero, section gradient |
| `--font` | Type stack. A brand font goes first; system fonts follow |
| `--radius` | One radius for cards, boxes, tables |
| `--s1`..`--s5` | Space scale; use these, not literals |
| `--wash`, `--glow-a`, `--glow-b`, `--shadow` | Background glows and card shadow; derive from accent and warm |

## Rebrand

1. **Resolve tokens** per [ui-lists](../../../development/shared/ui/references/ui-lists.md): the first `.ai/ui/branding.json` entry with non-empty `tokens` sets what it answers (color → the color tokens, type → `--font`, spacing → `--s1`..`--s5`, radius → `--radius`). The rest keep the template values. Reply notes `source: <name>`; no such entry → `source: generic default (no .ai/ui lists)`
2. Otherwise set `--accent`, `--accent-hi`, `--warm`, `--warm-ink`, `--deep`, `--deep-2`
3. Set `--font` to a brand font first in the stack, system fonts after. Never link a font file; the deck stays one file
4. Run `shot.sh`; check contrast on light, dark, and hero slides
5. Keep one accent; add a second brand color only as `--warm`

## Rules

| Rule | Why |
|---|---|
| Size in `rem`, using the template's `html` font-size | 1rem = 1% of a 16:9 slide; the deck scales to any window and letterboxes other ratios |
| One focal point per slide | Emphasize with two of size, weight, color; quiet the rest |
| Body text near-black on near-white; no gray text on a saturated fill | Contrast |
| Color is never the only signal | Tags and labels carry the same meaning in words |
| Decoration comes from CSS: gradients, masks, counters | No binary assets; the underline, ring, and badges are CSS and inline SVG |

## Accents

- Brush underline and stat ring: inline SVG in a CSS `mask`, painted with the accent. Edit the `path` to change the stroke
- Badges, section ghost numbers: CSS counters; no markup to maintain

## Motion

- Slide entrance is the `.slide` transition in [template.html](../template.html). Nothing loops
- `prefers-reduced-motion: reduce` removes transitions and transforms
- `?still` in the URL does the same; `shot.sh` uses it for stable screenshots
