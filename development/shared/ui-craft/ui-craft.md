---
name: ui-craft
description: Shape how a screen looks and moves - hierarchy, space, type, color, elevation, and a short motion budget. Use from ui, or when polishing look, motion, or visual consistency. Prefer the project's tokens.
argument-hint: "[screen or component]"
---

# Craft

How the screen looks and moves. The path is [ui-interaction](../ui-interaction/ui-interaction.md). A considered screen is treated as more usable. Decoration that does not serve the job comes off. Sources: [ui](../ui/ui.md#sources). Recipes: [interface-cheatsheet](../ui/references/interface-cheatsheet.md).

## Before drawing

- **Load nearest [ui-config](../ui-config/ui-config.md)** (`.ai/ui/config.json`): app vibe, tokens, chrome, avoid. App file overrides repo root
- **Resolve brand and design system first** ([ui-lists](../ui/references/ui-lists.md)): look from branding, build from design systems, first entry that answers wins, note `source: <name>`. Then read the project's components, type, color, space, radius, shadow, and motion. Compose from them
- Match two or three pieces on nearby screens
- A UI block in two places becomes a shared primitive. Similar-looking markup is not necessarily shared logic; UI blocks extract at 2, other code at 3 ([business-capability-structure](../../../shared/business-capability-structure.md)). Pass the record. Use slots for chrome
- When extracting a shared block, carry every helper and constant it references
- Theme is data. A color, radius, or duration that belongs to the theme is not a literal on the page. Values stay tokens ([check-design-tokens](../../../shared/check-design-tokens.sh))
- Prefer utility classes for short readable styling; plain CSS is fine; inline styles are allowed where needed. Tokens still required for the values
- A flourish lives on the component. Add a shared motion utility only when several components use that motion

## Hierarchy

- **One focal point.** Emphasize with two of size, weight, and color, not all three on every element
- To feature one thing, quiet the rest
- Body text is near-black on a near-white surface unless the tokens say otherwise
- Reading text stays in a measure of about 45 to 75 characters, and stays left aligned
- Large type uses a tighter line height. Small type uses a looser one

## Space and surface

- **Space from the project's scale.** With no scale, step by 4: 4, 8, 12, 16, 24, 32, 48, 64. Related items sit closer than unrelated groups
- Separate with space or a shift of surface. A border is the exception
- **One or two radii** on a screen. Concentric: outer = inner + padding
- **One overhead light.** Resting, raised, overlay. Hue-tinted layered shadows, 1px hairline rings, top specular, `radial-gradient` glow. No large blur. SVG: `drop-shadow`

## Type

- System stack, offline-first, zero font CDN. Display tracking `-0.02em`. `text-wrap: balance` / `pretty`. `tabular-nums` on numbers
- Optical icon alignment; icons sit with the text, not the geometric center

## Offline / PWA assets

Offline-capable web or PWA apps:

- Precache the core shell on service worker `install`
- On `activate`, run a resumable batched background download of every app asset and PNG
- Serve images cache-first
- Skip `loading="lazy"` on visible journey or primary art so transitions feel like an installed native app

## Color

- **One accent** for the primary action and for links. Status colors are signals: success, warning, danger
- Hue-tinted neutrals; never pure `#000` / `#fff`. Gradients `in oklch`. 60-30-10
- Gray text never sits on a colored fill. Prompt copy on a dark surface is near-white
- Contrast floors are in [ui-interaction](../ui-interaction/ui-interaction.md). Color is never the only signal

## Motion

The resolved branding entry, then project tokens, win. With none, use this budget.

| Token | Value | Use |
|---|---|---|
| fast | 150 ms | hover, press, color |
| tactile | cubic-bezier(.22, 1, .36, 1) | press |
| base | 300 ms | panels, rows |
| slow | 500 ms | modal, sheet |
| standard | cubic-bezier(0.4, 0, 0.2, 1) | almost all motion |
| bounce | cubic-bezier(0.34, 1.56, 0.64, 1) | one celebratory pulse. Never a loop |

| Intent | Do | Skip |
|---|---|---|
| press | `translateY(2px) scale(.97)`, tactile easing | a ripple on every row, an icon that morphs for show |
| enter | fade, or fade plus scale from about 0.94 | a fly-in from off screen, stagger delays as decoration |
| overlay | fade plus scale from about 0.95. A sheet has padding, radius, and shadow | frosted glass as the default |
| success | a soft color wash that settles | a row that flies to a distant icon |
| undo | a short reverse: fade and a few px back | a second celebration |
| negative | one brief flash, then a steady mark | shaking the page |
| celebration | one burst, then still. The outcome, or a short phrase, is the hero | a loop: wiggle, bounce, spin, or confetti that does not end |
| at a limit | one glow, only for that limit | glow on ordinary success |
| loading | skeleton shimmer in the content's shape | a spinner where the shape is known |
| primary moment | one shine, or a light bloom, on the single main control. Rare | shine on every button |
| hover | wrap in `@media (hover: hover)` | hover-only affordance on touch |
| reduced motion | durations collapse to a near-instant single pass | ignoring `prefers-reduced-motion` |

Meaning stays clear with motion off. Animate `transform` and `opacity` only.

Motion critic: [ui_motion-critic](../ui/references/ui_motion-critic.md). Peak-end / journey / warmth: [ui-lovability](../ui-lovability/ui-lovability.md).

## When the look is a guess

Put two or three options in front of a person. Keep the pick. Write down the refusals so the next pass does not rebuild them.

## Self-check

- [ ] Tokens and nearby primitives, not a one-off look
- [ ] One focal point, one accent, one overhead light
- [ ] Space from the scale, concentric radii, system type
- [ ] Motion from the table. Reduced motion still communicates
