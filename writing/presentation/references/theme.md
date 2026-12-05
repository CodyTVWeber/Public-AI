# Theme

One `:root` block at the top of the deck's `<style>` holds the whole look. Rebrand there; component CSS reads tokens only.

## Tokens

| Token | Default | Meaning |
|---|---|---|
| `--ink` | `#0e1a2f` | Text on light slides |
| `--dim` | `#53627a` | Secondary text. ≥ 4.5:1 on `--bg` |
| `--accent` | `#2f6bff` | The one accent: goal, links, badges |
| `--accent-hi` | `#8fb0ff` | Accent on dark slides. Lighter than `--accent` |
| `--warm` | `#f59e0b` | Fills and borders: today, human, highlight |
| `--warm-ink` | `#b45309` | Warm as text on light. ≥ 4.5:1 on white |
| `--bad` | `#e5484d` | Risk, negative |
| `--panel`, `--line` | `#fff`, `#dbe2ee` | Card fill and border (dark slides override) |
| `--bg` | `#f6f8fd` | Light slide gradient end |
| `--deep`, `--deep-2` | `#0a1224`, `#15285a` | Dark, hero, section gradient |
| `--font` | system stack | `ui-sans-serif, system-ui, ...` |
| `--radius` | `1.2rem` | One radius for cards, boxes, tables |
| `--s1`..`--s5` | `.6 1.2 2 3 4.8` rem | Space scale; use these, not literals |
| `--wash`, `--glow-a`, `--glow-b`, `--shadow` | derived | Background glows and card shadow; derive from accent and warm |

## Rebrand

1. **Resolve tokens** per [ui-lists](../../../skills/development/shared/ui/references/ui-lists.md): the first `.ai/ui/branding.json` entry with non-empty `tokens` sets what it answers (color → the color tokens, type → `--font`, spacing → `--s1`..`--s5`, radius → `--radius`). The rest keep the defaults above. Reply notes `source: <name>`; no such entry → `source: generic default (no .ai/ui lists)`
2. Otherwise set `--accent`, `--accent-hi`, `--warm`, `--warm-ink`, `--deep`, `--deep-2`
3. Set `--font` to a brand font first in the stack, system fonts after. Never link a font file; the deck stays one file
4. Run `shot.sh`; check contrast on light, dark, and hero slides
5. Keep one accent; add a second brand color only as `--warm`

## Rules

| Rule | Why |
|---|---|
| Size in `rem`; `html` is `min(1vw, 1.7778vh)` | 1rem = 1% of a 16:9 slide; the deck scales to any window and letterboxes other ratios |
| One focal point per slide | Emphasize with two of size, weight, color; quiet the rest |
| Body text near-black on near-white; no gray text on a saturated fill | Contrast |
| Color is never the only signal | Tags and labels carry the same meaning in words |
| Decoration comes from CSS: gradients, masks, counters | No binary assets; the underline, ring, and badges are CSS and inline SVG |

## Accents

- Brush underline and stat ring: inline SVG in a CSS `mask`, painted with the accent. Edit the `path` to change the stroke
- Badges, section ghost numbers: CSS counters; no markup to maintain

## Motion

- Slides fade and rise 0.8rem over 0.35s; nothing loops
- `prefers-reduced-motion: reduce` removes transitions and transforms
- `?still` in the URL does the same; `shot.sh` uses it for stable screenshots
